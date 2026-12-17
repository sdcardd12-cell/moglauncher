package craft.mog.ironbound;

import net.fabricmc.fabric.api.event.player.PlayerBlockBreakEvents;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.Blocks;
import net.minecraft.block.entity.BlockEntity;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.entity.ItemEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.ItemStack;
import net.minecraft.item.Items;
import net.minecraft.registry.Registries;
import net.minecraft.registry.tag.BlockTags;
import net.minecraft.registry.tag.TagKey;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.util.ItemScatterer;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Box;
import net.minecraft.util.math.Direction;
import net.minecraft.util.math.Vec3d;
import net.minecraft.world.World;
import org.jetbrains.annotations.Nullable;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Connected-ore vein mining.
 *
 * <p>When a player breaks an ore block, the six-neighbour flood fill finds
 * every connected ore of the same family (iron ore + deepslate iron ore count
 * as one family) up to {@code maxVeinSize} total blocks. Each extra block
 * drops its normal loot with the tool's enchantments, costs durability
 * ({@code durabilityPerBlock}, plus {@code deepslateBonusDurability} for
 * deepslate variants) and can roll bonus raw iron. Sneaking disables the
 * effect when {@code sneakDisables} is on, and the ore magnet pulls nearby
 * dropped items toward the player.
 */
public final class VeinMiner {
    /** Vanilla event 2001: block break particles + sound. */
    private static final int BLOCK_BROKEN_EVENT = 2001;

    /** Ore families, matched by the vanilla ore tags so modded ores that add
        themselves to those tags connect too. */
    private static final List<TagKey<Block>> ORE_TAGS = List.of(
        BlockTags.COAL_ORES,
        BlockTags.COPPER_ORES,
        BlockTags.IRON_ORES,
        BlockTags.GOLD_ORES,
        BlockTags.REDSTONE_ORES,
        BlockTags.LAPIS_ORES,
        BlockTags.DIAMOND_ORES,
        BlockTags.EMERALD_ORES
    );

    private static final Direction[] NEIGHBOURS = {
        Direction.UP, Direction.DOWN, Direction.NORTH, Direction.SOUTH, Direction.EAST, Direction.WEST
    };

    /** Re-entrancy guard. Extra blocks are removed without firing the player
        break event, but another mod could still route back into the handler. */
    private static final ThreadLocal<Boolean> MINING = ThreadLocal.withInitial(() -> Boolean.FALSE);

    private VeinMiner() {}

    public static void register() {
        PlayerBlockBreakEvents.AFTER.register(VeinMiner::afterBlockBreak);
    }

    /**
     * The ore family a block belongs to ("iron_ores", "diamond_ores", ...), or
     * {@code null} when the block is not an ore Ironbound should spread through.
     */
    @Nullable
    private static String oreFamily(BlockState state) {
        if (state.isOf(Blocks.NETHER_QUARTZ_ORE)) return "quartz";
        for (TagKey<Block> tag : ORE_TAGS) {
            if (state.isIn(tag)) return tag.id().getPath();
        }
        return null;
    }

    private static boolean isDeepslate(BlockState state) {
        String path = Registries.BLOCK.getId(state.getBlock()).getPath();
        return path.startsWith("deepslate_") || path.contains("deepslate");
    }

    private static void afterBlockBreak(
        World world,
        PlayerEntity player,
        BlockPos origin,
        BlockState originState,
        @Nullable BlockEntity blockEntity
    ) {
        if (world.isClient || !(world instanceof ServerWorld serverWorld)) return;
        if (MINING.get()) return;

        IronboundConfig config = IronboundConfig.current();
        if (!config.veinMining) return;
        if (config.sneakDisables && player.isSneaking()) return;

        String family = oreFamily(originState);
        if (family == null) return;

        // Hands and tools too weak for the ore don't get to chain it.
        ItemStack tool = player.getMainHandStack();
        if (tool.isEmpty() || !tool.isSuitableFor(originState)) return;

        MINING.set(Boolean.TRUE);
        try {
            boolean creative = player.isCreative();
            boolean iron = "iron_ores".equals(family);
            List<BlockPos> vein = findVein(serverWorld, origin, family, config.maxVeinSize);

            for (BlockPos pos : vein) {
                if (tool.isEmpty()) break;
                // Sneaking mid-vein stops the chain right there.
                if (config.sneakDisables && player.isSneaking()) break;

                BlockState state = serverWorld.getBlockState(pos);
                if (!family.equals(oreFamily(state))) continue;

                int cost = 0;
                if (!creative) {
                    cost = config.durabilityPerBlock
                        + (isDeepslate(state) ? config.deepslateBonusDurability : 0);
                    if (cost > 0) {
                        int remaining = tool.getMaxDamage() - tool.getDamage();
                        // Stop before a swing that would snap the tool; the
                        // last block is left for the player to finish.
                        if (remaining <= 1 || cost >= remaining) break;
                    }
                }

                // Drop with the player's tool so Fortune and Silk Touch apply
                // exactly like a normal break, then remove the block.
                BlockEntity be = serverWorld.getBlockEntity(pos);
                Block.dropStacks(state, serverWorld, pos, be, player, tool);
                serverWorld.removeBlock(pos, false);
                serverWorld.syncWorldEvent(BLOCK_BROKEN_EVENT, pos, Block.getRawIdFromState(state));

                if (iron && config.extraIronChance > 0
                    && player.getRandom().nextInt(100) < config.extraIronChance) {
                    ItemScatterer.spawn(
                        serverWorld,
                        pos.getX() + 0.5,
                        pos.getY() + 0.5,
                        pos.getZ() + 0.5,
                        new ItemStack(Items.RAW_IRON)
                    );
                }

                if (cost > 0) {
                    tool.damage(cost, player, EquipmentSlot.MAINHAND);
                }
            }

            if (config.magnetRadius > 0) {
                pullDrops(serverWorld, player, config.magnetRadius);
            }
        } finally {
            MINING.set(Boolean.FALSE);
        }
    }

    /**
     * Breadth-first search over the six axis neighbours, starting next to the
     * broken block. The origin itself is already air and is not counted, so a
     * cap of N means N total blocks including the one the player broke.
     */
    private static List<BlockPos> findVein(ServerWorld world, BlockPos origin, String family, int maxSize) {
        List<BlockPos> found = new ArrayList<>();
        int budget = Math.max(0, maxSize - 1);
        if (budget == 0) return found;

        Set<BlockPos> visited = new HashSet<>();
        ArrayDeque<BlockPos> queue = new ArrayDeque<>();
        visited.add(origin);
        for (Direction dir : NEIGHBOURS) {
            BlockPos next = origin.offset(dir);
            if (visited.add(next)) queue.add(next);
        }

        while (!queue.isEmpty() && found.size() < budget) {
            BlockPos pos = queue.poll();
            if (!family.equals(oreFamily(world.getBlockState(pos)))) continue;
            found.add(pos);
            if (found.size() >= budget) break;
            for (Direction dir : NEIGHBOURS) {
                BlockPos next = pos.offset(dir);
                if (visited.add(next)) queue.add(next);
            }
        }
        return found;
    }

    /** Gently pulls dropped items within {@code radius} blocks toward the player. */
    private static void pullDrops(ServerWorld world, PlayerEntity player, int radius) {
        double r = radius;
        Vec3d target = player.getPos().add(0.0, 0.6, 0.0);
        Box box = player.getBoundingBox().expand(r, r + 0.5, r);
        List<ItemEntity> drops = world.getEntitiesByClass(ItemEntity.class, box, item -> !item.isRemoved());
        for (ItemEntity item : drops) {
            Vec3d delta = target.subtract(item.getPos());
            double distance = delta.length();
            if (distance < 0.35) continue;
            double speed = Math.min(0.5, 0.14 + distance * 0.05);
            item.setVelocity(delta.normalize().multiply(speed));
            item.velocityModified = true;
        }
    }
}
