/**
 * Terms of Service and Privacy Policy shown on first launch. Bump
 * `LEGAL_VERSION` - together with `LEGAL_VERSION` in `src-tauri/src/types.rs` -
 * whenever either document changes in a way users need to agree to again;
 * everyone is then shown the consent screen on their next launch.
 */
export const LEGAL_VERSION = 1;
export const LEGAL_UPDATED = "December 17, 2026";

export type LegalDocId = "terms" | "privacy";

export interface LegalSection {
  heading: string;
  /** Paragraphs; a paragraph starting with "- " is shown as a bullet. */
  body: string[];
}

export interface LegalDoc {
  id: LegalDocId;
  title: string;
  summary: string;
  sections: LegalSection[];
}

export const TERMS: LegalDoc = {
  id: "terms",
  title: "Terms of Service",
  summary:
    "The rules for using MogLauncher. In short: play fair, own your copy of Minecraft, and use the launcher at your own risk.",
  sections: [
    {
      heading: "1. Accepting these terms",
      body: [
        "By installing or using MogLauncher (\"the launcher\") you agree to these Terms of Service and to the Privacy Policy. If you do not agree, do not use the launcher - choosing Decline closes it, and nothing is set up until you accept.",
      ],
    },
    {
      heading: "2. Not affiliated with Mojang or Microsoft",
      body: [
        "MogLauncher is an independent, community-made project by MogCraft. It is not an official Minecraft product and is not approved by or associated with Mojang AB or Microsoft. \"Minecraft\" is a trademark of Mojang AB.",
        "Minecraft itself is governed by the Minecraft End User License Agreement (EULA) and the Microsoft Services Agreement. By launching the game through MogLauncher you also agree to follow them.",
      ],
    },
    {
      heading: "3. Your accounts",
      body: [
        "Signing in with Microsoft happens directly with Microsoft - the launcher never sees your password. You are responsible for keeping your computer and your accounts secure.",
        "Offline mode is meant for playing single-player and on servers that allow it. It is not a way to get Minecraft without buying it; please own a legitimate copy of the game.",
      ],
    },
    {
      heading: "4. Mods, modpacks and third-party content",
      body: [
        "The Browse tab lets you download mods, resource packs, shaders and modpacks from Modrinth and CurseForge. That content is made by third parties, belongs to its authors and comes with its own licenses. MogCraft does not review it and is not responsible for what it does.",
        "Only install content you trust, and respect each creator's license and terms.",
      ],
    },
    {
      heading: "5. Fair use",
      body: [
        "- Do not use the launcher to cheat, harass other players, or break the rules of any server you join.",
        "- Do not redistribute modified builds of the launcher under the MogCraft or MogLauncher name in a way that could mislead people.",
        "MogCraft does not operate any public game servers or online services for the launcher. Servers you add are run by their own operators under their own rules.",
      ],
    },
    {
      heading: "6. Updates and source code",
      body: [
        "MogLauncher is local-first: it does not run a background self-updater and does not contact MogCraft servers. New builds are installed by downloading a release and running the installer yourself.",
        "The launcher's source code is published so anyone can audit it, build it, and contribute improvements.",
      ],
    },
    {
      heading: "7. Open source and no warranty",
      body: [
        "MogLauncher is open-source software released under the MIT License. It is provided \"as is\", without warranty of any kind. To the fullest extent allowed by law, the authors are not liable for any loss of data, worlds, accounts or other damages arising from its use. Back up the worlds you care about.",
      ],
    },
    {
      heading: "8. Changes to these terms",
      body: [
        "We may update these terms. When a change matters, the launcher will show this screen again and ask you to accept the new version before continuing.",
      ],
    },
    {
      heading: "9. Contact",
      body: [
        "Questions or concerns? Open an issue on the MogCraft project's issue tracker (see the repository link in Settings -> About).",
      ],
    },
  ],
};

export const PRIVACY: LegalDoc = {
  id: "privacy",
  title: "Privacy Policy",
  summary:
    "What the launcher sends, where, and why. Your accounts, worlds and files stay on your PC - we never sell or share your data.",
  sections: [
    {
      heading: "1. What stays on your computer",
      body: [
        "Your Minecraft account tokens, settings, skins, instances, worlds and game files are stored only on your own computer, under your user profile. None of it is uploaded to MogCraft.",
      ],
    },
    {
      heading: "2. Who the launcher talks to",
      body: [
        "To do its job the launcher connects to the following services, and transfers nothing beyond what is listed:",
        "- Microsoft, Xbox Live and Mojang - your Microsoft sign-in and the tokens it returns, only when you choose Microsoft sign-in.",
        "- Mojang download servers - which Minecraft version you are installing.",
        "- Fabric and Forge - which loader version you are installing.",
        "- Modrinth, CurseForge and their CDNs - your search terms and the content you install, only while you use Browse, the Performance Lab, or Ironbound installs.",
        "- textures.minecraft.net and crafatar.com - the account UUID whose skin is being shown.",
        "- Minecraft servers you add - a standard server status ping for the server list.",
        "- GitHub or your configured news feed URL - only if you choose to load a news feed or open a release page.",
        "- Discord - only if you enable Rich Presence and Discord is running on your machine, over local IPC.",
      ],
    },
    {
      heading: "3. No telemetry",
      body: [
        "MogLauncher ships with no analytics, no usage pings, no install identifiers and no remote administration hooks. Nothing is sent to MogCraft when you open the launcher or start a game.",
      ],
    },
    {
      heading: "4. Discord Rich Presence",
      body: [
        "Rich Presence talks to the Discord app on your own machine over local IPC; the launcher makes no network request for it. It is off by default and can be changed under Settings -> Discord Rich Presence.",
      ],
    },
    {
      heading: "5. What we never do",
      body: [
        "- We do not sell, rent or share your data with advertisers.",
        "- We do not bundle ads, offers or any other unwanted software.",
        "- We do not scan your computer or collect files from it.",
      ],
    },
    {
      heading: "6. Third-party services",
      body: [
        "The services listed above have their own privacy policies, which apply when the launcher talks to them on your behalf.",
      ],
    },
    {
      heading: "7. Your choices",
      body: [
        "You can sign out and remove saved accounts from the account switcher, turn off Rich Presence in Settings, clear the optional news feed URL, and uninstall the launcher to remove its data from your PC.",
      ],
    },
    {
      heading: "8. Changes to this policy",
      body: [
        "If this policy changes in a way that matters, the launcher will ask you to review and accept it again. Because the launcher has no remote configuration, the policy in force is always the one bundled with the build you are running.",
      ],
    },
  ],
};

export const LEGAL_DOCS: Record<LegalDocId, LegalDoc> = { terms: TERMS, privacy: PRIVACY };
