export type ActivationType = "Legacy (5x5)" | "Legacy (Per-Title)" | "SSA";
export type SupportStatus = "supported" | "testing" | "unsupported";
export type DownloadType = "game_files" | "launcher";
export type PlayabilityStatus =
  | "playable" // Normal state - playable with GFWL
  | "unplayable" // Completely unplayable (original form)
  | "community_alternative" // Has community project/alternative
  | "remastered_available"; // Has official remaster/GFWL-free version

export interface Game {
  id: string;
  title: string;
  slug: string;
  activationType: ActivationType;
  status: SupportStatus;
  description: string;
  releaseDate: string;
  developer: string;
  publisher: string;
  genres: string[];
  platforms: string[];
  imageUrl?: string;
  discordLink?: string;
  redditLink?: string;
  wikiLink?: string;
  steamDBLink?: string;
  featureEnabled?: boolean;
  readyToPublish?: boolean;
  publishedAt?: Date;
  publishedBy?: string;
  downloadLink?: string;
  fileName?: string;
  /** What the primary download is. Defaults to game files. */
  downloadType?: DownloadType;
  /**
   * Whether the hosted download still needs GFWL / 5x5.
   * Defaults to true. Set false for community builds that strip GFWL.
   */
  downloadRequiresGfwl?: boolean;
  purchaseLink?: string;
  gogDreamlistLink?: string;
  instructions?: string[];
  virusTotalUrl?: string;
  knownIssues?: string[];
  communityTips?: string[];
  /**
   * Optional per-game play/activation note shown under the badges.
   * Use this instead of generic 5x5/SSA copy when the hosted files differ
   * from the original GFWL activation type.
   */
  activationNotes?: string;
  additionalDRM?: string;
  // New playability fields
  playabilityStatus?: PlayabilityStatus; // Defaults to "playable" if not set
  isUnplayable?: boolean; // Marks if the original game is unplayable (independent of alternatives)
  communityAlternativeName?: string; // e.g., "Project Celeste"
  communityAlternativeUrl?: string; // Website/store page URL for the community alternative
  communityAlternativeDownloadLink?: string; // Direct download link (optional)
  /** VirusTotal URL-scan report for communityAlternativeDownloadLink only (not the main download). */
  communityAlternativeVirusTotalUrl?: string;
  remasteredName?: string; // e.g., "FlatOut: Ultimate Carnage Collector's Edition"
  remasteredPlatform?: string; // e.g., "Steam", "Epic Games", etc.
}

export const games: Game[] = [
  {
    id: "shadowrun",
    title: "Shadowrun",
    slug: "shadowrun",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "A team-based, round-based multiplayer shooter that blends modern weaponry and ancient magic within a Shadowrun setting",
    releaseDate: "May 29, 2007",
    developer: "FASA Studios",
    publisher: "Microsoft Studios",
    genres: ["Action", "Adventure", "First-Person Shooter"],
    platforms: ["Windows", "Xbox 360"],
    imageUrl: "/games/shadowrun_art.jpg",
    discordLink: "https://discord.gg/shadowrun",
    redditLink: "https://www.reddit.com/r/shadowrunfps/",
    featureEnabled: true,
    downloadLink: "https://downloads.shadowrunfps.com/launcher/Shadowrun%20FPS%20Launcher%20Setup%200.9.112.exe",
    fileName: "Shadowrun FPS Launcher",
    downloadType: "launcher",
    // Set downloadRequiresGfwl: false and update activationNotes when the 1.5 GFWL-stripped launcher is published.
    activationNotes:
      "Shadowrun RE 1.5 has removed GFWL, uses Discord to sign in.",
    // purchaseLink: "https://www.gog.com/en/game/shadowrun_returns",
    virusTotalUrl:
      "https://www.virustotal.com/gui/url/5c3783fa496b5e468c580cf7cf30820a107451aea22ff7eaae68513a6ca00432/detection",
    knownIssues: [
      "Some users may experience sign-in issues on the first attempt",
      "Must install GFWL & DirectX to run.",
    ],
    communityTips: [
      "Join our Discord server to share and find more tips from other players!",
    ],
    wikiLink: "https://www.pcgamingwiki.com/wiki/Shadowrun",

    gogDreamlistLink: "https://www.gog.com/dreamlist/game/shadowrun-2007",
  },
  {
    id: "007-quantum-of-solace",
    title: "007: Quantum of Solace",
    slug: "007-quantum-of-solace",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "007: Quantum of Solace is a singleplayer and multiplayer first-person and third-person action, FPS and shooter game in the James Bond 007 series.",
    releaseDate: "October 31, 2008",
    developer: "Treyarch",
    publisher: "Activision",
    genres: ["Action", "First-Person Shooter"],
    platforms: ["Windows", "Xbox 360"],
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/3/3e/007-_Quantum_of_Solace_-_Cover.png/300px-007-_Quantum_of_Solace_-_Cover.png",
    downloadLink: "https://archive.org/download/007-qo-s-gfwl/007QoS_GFWL.rar",
    fileName: "007 Quantum of Solace GFWL",
    virusTotalUrl:
      "https://www.virustotal.com/gui/url/5767cfa2373b0b330b8c436d7ea829fb9a9306e2c419357afcd4d590b1af17a2/detection",
    featureEnabled: true,
    knownIssues: [
      "Some users may experience sign-in issues on the first attempt",
      "Achievements may not sync properly in some cases",
    ],
    wikiLink: "https://www.pcgamingwiki.com/wiki/007:_Quantum_of_Solace",
  },
  {
    id: "ace-combat-assault-horizon",
    title: "Ace Combat: Assault Horizon - Enhanced Edition",
    slug: "ace-combat-assault-horizon",
    activationType: "SSA",
    status: "unsupported",
    description:
      "Ace Combat: Assault Horizon is a singleplayer and multiplayer first-person and third-person action and vehicle combat game in the Ace Combat series.",
    releaseDate: "January 25, 2013",
    developer: "Project Aces",
    publisher: "BANDAI NAMCO Entertainment",
    genres: ["Action", "Flight", "Simulation"],
    platforms: ["Windows"],
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/en/3/3d/Ace_Combat_Assault_Horizon.png",
    featureEnabled: true,
    purchaseLink:
      "https://store.steampowered.com/app/228400/Ace_Combat_Assault_Horizon__Enhanced_Edition/",
  },
  {
    id: "age-of-empires-online",
    title: "Age of Empires Online",
    slug: "age-of-empires-online",
    activationType: "SSA",
    status: "unsupported",
    description:
      "Free-to-play real-time strategy game with persistent civilizations.",
    releaseDate: "August 16, 2011",
    developer: "Gas Powered Games",
    publisher: "Microsoft Studios",
    genres: ["Real-Time Strategy"],
    platforms: ["Windows"],
    imageUrl:
      "https://images.pcgamingwiki.com/2/2d/Age_of_Empires_Online_cover.jpg",
    featureEnabled: true,
    downloadLink: "https://www.projectceleste.com/",
    fileName: "Project Celeste - Age of Empires Online",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Age_of_Empires_Online",
    playabilityStatus: "community_alternative",
    communityAlternativeName: "Project Celeste",
  },
  {
    id: "afl-live",
    title: "AFL Live",
    slug: "afl-live",
    activationType: "Legacy (Per-Title)",
    status: "testing",
    description: "Australian Football League sports simulation game.",
    releaseDate: "June 06, 2012",
    developer: "Big Ant Studios",
    publisher: "Tru Blu Entertainment",
    genres: ["Sports"],
    platforms: ["Windows"],
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/1/1a/AFL_Live_cover.jpg/300px-AFL_Live_cover.jpg",
    wikiLink: "https://www.pcgamingwiki.com/wiki/AFL_Live",
    featureEnabled: true,
  },
  {
    id: "batman-arkham-asylum",
    title: "Batman: Arkham Asylum",
    slug: "batman-arkham-asylum",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "Batman: Arkham Asylum is a singleplayer third-person action, adventure, metroidvania and stealth game in the Batman: Arkham series.",
    releaseDate: "September 15, 2009",
    developer: "Rocksteady Studios",
    publisher: "Warner Bros. Interactive Entertainment",
    genres: ["Action", "Adventure", "Stealth"],
    platforms: ["Windows"],
    featureEnabled: true,
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/en/thumb/4/42/Batman_Arkham_Asylum_Videogame_Cover.jpg/250px-Batman_Arkham_Asylum_Videogame_Cover.jpg",
    purchaseLink:
      "https://store.steampowered.com/app/35140/Batman_Arkham_Asylum_Game_of_the_Year_Edition/",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Batman:_Arkham_Asylum",
  },
  {
    id: "batman-arkham-city",
    title: "Batman: Arkham City",
    slug: "batman-arkham-city",
    activationType: "SSA",
    status: "unsupported",
    description:
      "Open-world sequel to Batman: Arkham Asylum set in a prison district.",
    releaseDate: "November 22, 2011",
    developer: "Rocksteady Studios",
    publisher: "Warner Bros. Interactive Entertainment",
    genres: ["Action", "Adventure", "Stealth"],
    platforms: ["Windows"],
    featureEnabled: true,
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/e/e0/Batman_Arkham_City_cover.jpg/300px-Batman_Arkham_City_cover.jpg",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Batman:_Arkham_City",
    steamDBLink: "https://steamdb.info/app/57400/",
    purchaseLink:
      "https://store.steampowered.com/app/200260/Batman_Arkham_City__Game_of_the_Year_Edition/",
    knownIssues: [
      "Batman Arkham City never had ZDPP, but it had SecuROM's Release Control (date check) in every version pre-Steam",
    ],
  },
  {
    id: "battle-vs-chess",
    title: "Battle vs. Chess",
    slug: "battle-vs-chess",
    activationType: "SSA",
    status: "unsupported",
    description: "Chess game with battle animations and various game modes.",
    releaseDate: "May 17, 2011",
    developer: "Targem Games",
    publisher: "TopWare Interactive",
    genres: ["Strategy", "Turn-Based", "Chess"],
    platforms: ["Windows"],
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/3/39/Battle_vs_Chess_cover.jpg/300px-Battle_vs_Chess_cover.jpg",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Battle_vs._Chess",
    featureEnabled: true,
    purchaseLink: "https://www.gog.com/en/game/battle_vs_chess",
  },
  {
    id: "battlestations-pacific",
    title: "Battlestations: Pacific",
    slug: "battlestations-pacific",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "Naval and aerial combat simulator set in the Pacific theater of WWII.",
    releaseDate: "May 12, 2009",
    developer: "Eidos Hungary",
    publisher: "Square Enix",
    genres: ["Action", "Simulation"],
    platforms: ["Windows"],
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/8/8f/Battlestations_Pacific_Coverart.jpg/300px-Battlestations_Pacific_Coverart.jpg",
    purchaseLink:
      "https://store.steampowered.com/app/8170/Battlestations_Pacific/",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Battlestations:_Pacific",
  },
  {
    id: "bioshock-2",
    title: "BioShock 2",
    slug: "bioshock-2",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "First-person shooter and sequel to BioShock, set in the underwater city of Rapture.",
    releaseDate: "February 9, 2010",
    developer: "2K Games",
    publisher: "2K Games",
    genres: ["Action", "First-Person Shooter"],
    platforms: ["Windows"],
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/3/33/BioShock_2_cover.jpg/300px-BioShock_2_cover.jpg",
    purchaseLink: "https://store.steampowered.com/app/8850/BioShock_2/",
    wikiLink: "https://www.pcgamingwiki.com/wiki/BioShock_2",
  },
  {
    id: "blacklight-tango-down",
    title: "Blacklight: Tango Down",
    slug: "blacklight-tango-down",
    activationType: "SSA",
    status: "unsupported",
    description: "Futuristic first-person shooter with multiplayer focus.",
    releaseDate: "July 14, 2010",
    developer: "Zombie Studios",
    publisher: "Ignition Entertainment",
    genres: ["Action", "First-Person Shooter"],
    platforms: ["Windows"],
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/b/b2/Blacklight_Tango_Down_cover.jpg/300px-Blacklight_Tango_Down_cover.jpg",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Blacklight:_Tango_Down",
    // purchaseLink:
    //   "https://store.steampowered.com/app/27330/Blacklight_Tango_Down/",
  },
  {
    id: "blazblue-calamity-trigger",
    title: "BlazBlue: Calamity Trigger",
    slug: "blazblue-calamity-trigger",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "2D fighting game with anime-style graphics and complex mechanics.",
    releaseDate: "August 20, 2010",
    developer: "Arc System Works",
    publisher: "H2 Interactive",
    genres: ["Fighting"],
    platforms: ["Windows"],
    featureEnabled: true,
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/5/5a/BlazBlue_Calamity_Trigger.jpg/300px-BlazBlue_Calamity_Trigger.jpg",
    wikiLink: "https://www.pcgamingwiki.com/wiki/BlazBlue:_Calamity_Trigger",
    purchaseLink:
      "https://store.steampowered.com/app/263300/BlazBlue_Calamity_Trigger/",
  },
  {
    id: "bulletstorm",
    title: "Bulletstorm",
    slug: "bulletstorm",
    activationType: "SSA",
    status: "unsupported",
    description: "First-person shooter that rewards creative kills and combos.",
    releaseDate: "February 22, 2011",
    developer: "People Can Fly",
    publisher: "Electronic Arts",
    genres: ["Action", "First-Person Shooter", "Adventure"],
    platforms: ["Windows"],
    featureEnabled: true,
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/e/ec/Bulletstorm_cover.jpg/300px-Bulletstorm_cover.jpg",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Bulletstorm",
    purchaseLink:
      "https://store.steampowered.com/app/501590/Bulletstorm_Full_Clip_Edition/",
  },
  {
    id: "carneyvale-showtime",
    title: "CarneyVale: Showtime",
    slug: "carneyvale-showtime",
    activationType: "SSA",
    status: "unsupported",
    description:
      "Physics-based puzzle game where you control an acrobat through dangerous circus acts.",
    releaseDate: "November 11, 2010",
    developer: "SingaporeMIT Gambit Game Lab",
    publisher: "Microsoft Games Studios",
    genres: ["Puzzle"],
    platforms: ["Windows"],
    featureEnabled: true,
    imageUrl:
      "https://images.pcgamingwiki.com/7/70/CarneyVale_Showtime_cover.png",
    wikiLink: "https://www.pcgamingwiki.com/wiki/CarneyVale:_Showtime",
    downloadLink: "https://www.myabandonware.com/game/carneyvale-showtime-kzp",
    fileName: "CarneyVale: Showtime - MyAbandonware",
  },
  {
    id: "colin-mcrae-dirt-2",
    title: "Colin McRae: DiRT 2",
    slug: "colin-mcrae-dirt-2",
    activationType: "SSA",
    status: "unsupported",
    description:
      "Off-road racing game featuring various disciplines of rally racing.",
    releaseDate: "December 04, 2009",
    developer: "Codemasters",
    publisher: "Feral Interactive",
    genres: ["Racing"],
    platforms: ["Windows"],
    featureEnabled: true,
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/6/61/Colin_McRae_DiRT_2_cover.jpeg/300px-Colin_McRae_DiRT_2_cover.jpeg",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Colin_McRae:_DiRT_2",
  },
  {
    id: "crash-time-4",
    title: "Crash Time 4: The Syndicate",
    slug: "crash-time-4",
    activationType: "SSA",
    status: "unsupported",
    description:
      "Racing and action game based on the German TV series 'Alarm for Cobra 11'.",
    releaseDate: "December 23, 2010",
    developer: "Synthetik Studios",
    publisher: "Bigben Interactive",
    genres: ["Racing"],
    platforms: ["Windows"],
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/e/e9/CrashTime4Cover.png/300px-CrashTime4Cover.png",
    redditLink: "https://www.reddit.com/r/CrashTime/",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Crash_Time_4:_The_Syndicate",
    downloadLink:
      "https://archive.org/download/crashtime4thesyndicateinstalleWindows10Compatible/Crash%20Time%204%20-%20The%20Syndicate%20Installer.exe",
    fileName: "Crash Time 4: The Syndicate Installer",
    featureEnabled: true,
    virusTotalUrl:
      "https://www.virustotal.com/gui/url/723cb0859c6b902bec6b2f93a6f380f405ec80c6df2a4c7020b7f4e7993b412f/detection",
    discordLink: "https://discord.gg/5JFEf9jU7A",
  },
  {
    id: "dark-souls-prepare-to-die",
    title: "Dark Souls: Prepare to Die Edition",
    slug: "dark-souls-prepare-to-die",
    activationType: "SSA",
    status: "unsupported",
    description:
      "Challenging action RPG known for its difficulty and atmospheric world.",
    releaseDate: "August 23, 2012",
    developer: "FromSoftware",
    publisher: "FromSoftware",
    genres: ["Action", "Adventure", "RPG"],
    platforms: ["Windows"],
    featureEnabled: true,
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/4/41/Dark_Souls_-_Prepare_to_Die_Edition_-_cover.jpg/300px-Dark_Souls_-_Prepare_to_Die_Edition_-_cover.jpg",
    redditLink: "https://www.reddit.com/r/darksouls/",
    wikiLink:
      "https://www.pcgamingwiki.com/wiki/Dark_Souls:_Prepare_to_Die_Edition",
  },
  {
    id: "dark-void",
    title: "Dark Void",
    slug: "dark-void",
    activationType: "SSA",
    status: "unsupported",
    description: "Third-person shooter with jetpack-based aerial combat.",
    releaseDate: "January 19, 2010",
    developer: "Airtight Games",
    publisher: "Capcom",
    genres: ["Action", "Adventure", "Third-Person Shooter"],
    platforms: ["Windows"],
    featureEnabled: true,
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/5/56/Dark_Void_cover.jpg/300px-Dark_Void_cover.jpg",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Dark_Void",
  },
  {
    id: "dead-rising-2",
    title: "Dead Rising 2",
    slug: "dead-rising-2",
    activationType: "SSA",
    status: "unsupported",
    description:
      "Open-world survival horror game featuring zombie hordes and improvised weapons.",
    releaseDate: "September 28, 2010",
    developer: "Blue Castle Games",
    publisher: "Capcom",
    genres: ["Action", "Adventure", "Survival Horror"],
    platforms: ["Windows"],
    featureEnabled: true,
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/5/56/Dark_Void_cover.jpg/300px-Dark_Void_cover.jpg",
    purchaseLink: "https://store.steampowered.com/app/45740/Dead_Rising_2/",
    redditLink: "https://www.reddit.com/r/deadrising/",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Dead_Rising_2",
  },
  {
    id: "dead-rising-2-off-the-record",
    title: "Dead Rising 2: Off the Record",
    slug: "dead-rising-2-off-the-record",
    activationType: "SSA",
    status: "unsupported",
    description:
      "Alternate version of Dead Rising 2 featuring Frank West from the original game.",
    releaseDate: "October 11, 2011",
    developer: "Capcom Vancouver",
    publisher: "Capcom",
    genres: ["Action", "Adventure", "Survival Horror"],
    platforms: ["Windows"],
    featureEnabled: true,
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/b/b4/Dead_Rising_2_Off_The_Record_cover.jpg/300px-Dead_Rising_2_Off_The_Record_cover.jpg",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Dead_Rising_2:_Off_the_Record",
    purchaseLink:
      "https://store.steampowered.com/app/45770/Dead_Rising_2_Off_the_Record/",
  },
  {
    id: "dirt-3",
    title: "DiRT 3",
    slug: "dirt-3",
    activationType: "SSA",
    status: "unsupported",
    description:
      "Rally racing game with various disciplines and weather conditions.",
    releaseDate: "May 24, 2011",
    developer: "Codemasters",
    publisher: "Feral Interactive",
    genres: ["Racing"],
    platforms: ["Windows"],
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/1/13/DiRT_3_cover.jpg/300px-DiRT_3_cover.jpg",
    wikiLink: "https://www.pcgamingwiki.com/wiki/DiRT_3",
    downloadLink: "https://archive.org/download/di-rt-3-gfwl/DiRT3_GFWL.rar",
    fileName: "DiRT 3 GFWL",
    featureEnabled: true,
    virusTotalUrl:
      "https://www.virustotal.com/gui/url/b3255173babfb41344895b19ab21958c1a06ac5694542a58bcbc67de34c189ef?nocache=1",
  },
  {
    id: "f1-2010",
    title: "F1 2010",
    slug: "f1-2010",
    activationType: "SSA",
    status: "unsupported",
    description:
      "Official Formula 1 racing simulation game for the 2010 season.",
    releaseDate: "September 22, 2010",
    developer: "Codemasters Birmingham",
    publisher: "Codemasters",
    genres: ["Racing"],
    platforms: ["Windows"],
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/2/2e/F1_2010_cover.jpg/300px-F1_2010_cover.jpg",
    wikiLink: "https://www.pcgamingwiki.com/wiki/F1_2010",
    downloadLink: "https://archive.org/download/f-1-2010-gfwl/F1_2010_GFWL.rar",
    fileName: "F1 2010 GFWL",
    featureEnabled: true,
    virusTotalUrl:
      "https://www.virustotal.com/gui/url/0465292e57a5167b1b5b031c0730aaa31b130d9d3d66abc0619b86feee9096fe/detection",
  },
  {
    id: "f1-2011",
    title: "F1 2011",
    slug: "f1-2011",
    activationType: "SSA",
    status: "unsupported",
    description:
      "Official Formula 1 racing simulation game for the 2011 season.",
    releaseDate: "September 20, 2011",
    developer: "Codemasters Birmingham",
    publisher: "Codemasters",
    genres: ["Racing"],
    platforms: ["Windows"],
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/d/d7/F1_2011_cover.jpg/300px-F1_2011_cover.jpg",
    downloadLink: "https://archive.org/download/f-1-2011-gfwl/F1_2011_GFWL.rar",
    wikiLink: "https://www.pcgamingwiki.com/wiki/F1_2011",
    fileName: "F1 2011 GFWL",
    featureEnabled: true,
    virusTotalUrl:
      "https://www.virustotal.com/gui/url/6d3fb5667f82f8cead8403ca84be0d83ebc15a20bd53a45db17bb348d1aca551/detection",
  },
  {
    id: "fable-3",
    title: "Fable III",
    slug: "fable-3",
    activationType: "SSA",
    status: "unsupported",
    description:
      "Action RPG where players can shape the world of Albion through their choices.",
    releaseDate: "May 17, 2011",
    developer: "Lionhead Studios",
    publisher: "Microsoft Game Studios",
    genres: ["Action", "Adventure", "RPG"],
    platforms: ["Windows"],
    featureEnabled: true,
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/6/61/Fable3_cover.jpg/300px-Fable3_cover.jpg",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Fable_III",
    knownIssues: [
      "The game has a DLC check - both players must have the same (or no) DLC installed to join each other.",
      "Also once DLC is loaded onto the save, it won't load if the DLC is gone.",
    ],
  },
  {
    id: "fallout-3",
    title: "Fallout 3",
    slug: "fallout-3",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "Post-apocalyptic open-world RPG set in the ruins of Washington D.C.",
    releaseDate: "October 28, 2008",
    developer: "Bethesda Game Studios",
    publisher: "Bethesda Softworks",
    genres: ["RPG", "Open World", "Survival"],
    platforms: ["Windows"],
    featureEnabled: true,
    imageUrl: "https://www.pcgamingwiki.com/wiki/File:Fallout_3_cover.jpg",
    purchaseLink: "https://store.steampowered.com/app/22300/Fallout_3/",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Fallout_3",
  },
  {
    id: "flatout-ultimate-carnage",
    title: "FlatOut: Ultimate Carnage",
    slug: "flatout-ultimate-carnage",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "Demolition derby-style racing game with destructible environments.",
    releaseDate: "August 1, 2008",
    developer: "Bugbear Entertainment",
    publisher: "Strategy First",
    genres: ["Racing"],
    platforms: ["Windows"],
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/a/a8/FlatOut_Ultimate_Carnage_cover.jpg/300px-FlatOut_Ultimate_Carnage_cover.jpg",
    featureEnabled: true,
    purchaseLink:
      "https://store.steampowered.com/app/12360/FlatOut_Ultimate_Carnage_Collectors_Edition/",
    wikiLink: "https://www.pcgamingwiki.com/wiki/FlatOut:_Ultimate_Carnage",
    playabilityStatus: "remastered_available",
    remasteredName: "FlatOut: Ultimate Carnage Collector's Edition",
    remasteredPlatform: "Steam",
  },
  {
    id: "fuel",
    title: "Fuel",
    slug: "fuel",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "Open-world racing game set in a post-apocalyptic United States.",
    releaseDate: "July 5, 2009",
    developer: "Asobo Studio",
    publisher: "Codemasters",
    genres: ["Racing"],
    platforms: ["Windows"],
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/e/ee/FUEL_cover.jpg/300px-FUEL_cover.jpg",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Fuel_(video_game)",
    featureEnabled: true,
    downloadLink:
      "https://archive.org/download/fuel-2009-video-game/Fuel%20%282009%20Video%20Game%29.iso",
    fileName: "Fuel (2009 Video Game)",
    virusTotalUrl:
      "https://www.virustotal.com/gui/url/87fad18181998e22462e7949d30843ac8ac814d1f6d798c35e875e13a6bc776e/detection",
  },
  {
    id: "game-room",
    title: "Game Room",
    slug: "game-room",
    activationType: "SSA",
    status: "unsupported",
    description: "Virtual arcade featuring classic arcade and console games.",
    releaseDate: "March 24, 2010",
    developer: "Krome Studios",
    publisher: "Microsoft Game Studios",
    genres: ["Simulation"],
    platforms: ["Windows"],
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/6/6e/Game_Room_cover.jpg/300px-Game_Room_cover.jpg",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Game_Room",
  },
  {
    id: "gears-of-war",
    title: "Gears of War",
    slug: "gears-of-war",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "Third-person shooter featuring humanity's struggle against the Locust Horde.",
    releaseDate: "November 6, 2007",
    developer: "Epic Games",
    publisher: "Microsoft Game Studios",
    genres: ["Action", "Adventure", "Third-Person Shooter"],
    platforms: ["Windows"],
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/5/5d/Gears_of_War_cover.jpg/300px-Gears_of_War_cover.jpg",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Gears_of_War",
    featureEnabled: true,
    purchaseLink:
      "https://store.steampowered.com/app/2523720/Gears_of_War_Reloaded/",
    downloadLink:
      "https://archive.org/download/gears-of-war-classic-collection/Gears%20of%20War%20-%20Classic%20Collection.zip",
    fileName: "Gears of War Classic Collection",
    virusTotalUrl:
      "https://www.virustotal.com/gui/url/c9b81445579d122d0a737666f1f4a79078ee756bf27ab912d0cffa2915d8d078/detection",
    redditLink: "https://www.reddit.com/r/GearsOfWar/",
  },
  {
    id: "gotham-city-impostors",
    title: "Gotham City Impostors",
    slug: "gotham-city-impostors",
    activationType: "SSA",
    status: "unsupported",
    description:
      "First-person shooter set in the Batman universe with customizable characters.",
    releaseDate: "February 7, 2012",
    developer: "Monolith Productions",
    publisher: "Warner Bros. Interactive Entertainment",
    genres: ["Action", "Adventure", "First-Person Shooter"],
    platforms: ["Windows"],
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/6/62/Gotham_City_Impostors_cover.jpg/300px-Gotham_City_Impostors_cover.jpg",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Gotham_City_Impostors",
    featureEnabled: true,
    knownIssues: [
      "You will need to be logged in to LIVE to even get past the title screen. A valid product key is mandatory to play!",
    ],
    downloadLink:
      "https://archive.org/download/gotham-city-impostors-gfwl/Gotham_City_Impostors_GFWL.rar",
    fileName: "Gotham City Impostors GFWL",
    virusTotalUrl:
      "https://www.virustotal.com/gui/url/7a432402677b642451de6ae79cd57400c747d20920c40735414fbe20a34aea33/detection",
  },
  {
    id: "grand-theft-auto-4",
    title: "Grand Theft Auto IV",
    slug: "grand-theft-auto-4",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "Open-world action game following immigrant Niko Bellic in Liberty City.",
    releaseDate: "December 02, 2008",
    developer: "Rockstar North",
    publisher: "Rockstar Games",
    genres: ["Action", "Adventure", "Open World"],
    platforms: ["Windows"],
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/en/thumb/b/b7/Grand_Theft_Auto_IV_cover.jpg/250px-Grand_Theft_Auto_IV_cover.jpg",
    discordLink: "https://discord.gg/yJk32PapSx",
    redditLink: "",
    featureEnabled: true,
    downloadLink: "",
    purchaseLink:
      "https://store.steampowered.com/app/3240220/Grand_Theft_Auto_V_Enhanced/",
    knownIssues: [
      "Some users may experience sign-in issues on the first attempt",
      "Achievements may not sync properly in some cases",
    ],
    communityTips: [
      "Join our Discord server to share and find more tips from other players!",
    ],
  },
  {
    id: "grand-theft-auto-episodes-from-liberty-city",
    title: "Grand Theft Auto: Episodes from Liberty City",
    slug: "grand-theft-auto-episodes-from-liberty-city",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "Standalone expansion for GTA IV featuring two additional stories.",
    releaseDate: "April 12, 2010",
    developer: "Rockstar North",
    publisher: "Rockstar Games",
    genres: ["Action", "Adventure", "Open World"],
    platforms: ["Windows"],
    imageUrl:
      "https://static.wikia.nocookie.net/gtawiki/images/2/21/GTA_EFLC_Neutral_Cover.jpg/revision/latest/scale-to-width-down/1000?cb=20220311140119",
    featureEnabled: true,
    purchaseLink:
      "https://store.steampowered.com/app/12220/Grand_Theft_Auto_Episodes_from_Liberty_City/",
  },
  {
    id: "halo-2",
    title: "Halo 2",
    slug: "halo-2",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "Halo 2 is a singleplayer and multiplayer first-person action, FPS and shooter game in the Halo series.",
    releaseDate: "May 17, 2007",
    developer: "Bungie",
    publisher: "Microsoft Game Studios",
    genres: ["FPS", "Multiplayer", "Singleplayer"],
    platforms: ["Windows", "Xbox 360"],
    imageUrl: "/games/Halo_2_cover.jpg",
    discordLink: "https://discord.gg/haloclassichub",
    featureEnabled: true,
  },
  {
    id: "hour-of-victory",
    title: "Hour of Victory",
    slug: "hour-of-victory",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "World War II first-person shooter with multiple playable characters.",
    releaseDate: "February 22, 2008",
    developer: "N-Fusion Interactive",
    publisher: "Midway Games",
    genres: ["Action", "Adventure", "First-Person Shooter"],
    platforms: ["Windows"],
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/9/99/Hour_of_Victory_-_cover.jpg/300px-Hour_of_Victory_-_cover.jpg",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Hour_of_Victory",
    downloadLink:
      "https://archive.org/download/hour-of-victory-gfwl/HourOfVictory_GFWL.rar",
    fileName: "Hour of Victory GFWL",
    virusTotalUrl:
      "https://www.virustotal.com/gui/url/64e704bff607c0e2fcb15474fd59e73ca1a3b6e65353a2b7b09d3effbfa2d992/detection",
    knownIssues: ["Must install GFWL before installing the game."],
  },
  {
    id: "insanely-twisted-shadow-planet",
    title: "Insanely Twisted Shadow Planet",
    slug: "insanely-twisted-shadow-planet",
    activationType: "Legacy (Per-Title)",
    status: "testing",
    description: "2D action-adventure game with unique silhouette art style.",
    releaseDate: "April 17, 2012",
    developer: "Alternative Games",
    publisher: "Microsoft Game Studios",
    genres: ["Action", "Adventure", "Platformer"],
    platforms: ["Windows"],
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/c/ca/Insanely_Twisted_Shadow_Planet_-_cover.jpg/300px-Insanely_Twisted_Shadow_Planet_-_cover.jpg",
    wikiLink:
      "https://www.pcgamingwiki.com/wiki/Insanely_Twisted_Shadow_Planet",
    purchaseLink:
      "https://store.steampowered.com/app/205730/Insanely_Twisted_Shadow_Planet/",
  },
  {
    id: "iron-brigade",
    title: "Iron Brigade",
    slug: "iron-brigade",
    activationType: "SSA",
    status: "unsupported",
    description:
      "Tower defense and third-person shooter hybrid set in an alternate 1940s.",
    releaseDate: "August 13, 2012",
    developer: "Double Fine Productions",
    publisher: "Microsoft Game Studios",
    genres: ["Action", "Adventure", "Third-Person Shooter"],
    platforms: ["Windows"],
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/2/20/Iron_Brigade.jpg/300px-Iron_Brigade.jpg",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Iron_Brigade",
    featureEnabled: true,
  },
  {
    id: "juiced-2-hot-import-nights",
    title: "Juiced 2: Hot Import Nights",
    slug: "juiced-2-hot-import-nights",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "Juiced 2: Hot Import Nights is a racing game that features a variety of cars and tracks.",
    releaseDate: "November 16, 2007",
    developer: "Juiced Games",
    publisher: "THQ",
    genres: ["Racing"],
    platforms: ["Windows"],
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/c/c1/Juiced_2-_Hot_Import_Nights_-_Cover.jpg/300px-Juiced_2-_Hot_Import_Nights_-_Cover.jpg",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Juiced_2:_Hot_Import_Nights",
    featureEnabled: true,
    downloadLink:
      "https://archive.org/download/juiced-2-hi-n-gfwl/Juiced_2_HiN_GFWL.rar",
    fileName: "Juiced 2: Hot Import Nights GFWL",
    virusTotalUrl:
      "https://www.virustotal.com/gui/url/d4917e4317d98b7ab551d21532ab0ecf841aea46ff20d67fec6e7b635dc0ec13/detection",
    knownIssues: [
      "LIVE Career mode has never worked and it's impossible to make it work, custom LIVE races work though",
    ],
  },
  {
    id: "kane-and-lynch-dead-men",
    title: "Kane & Lynch: Dead Men",
    slug: "kane-and-lynch-dead-men",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "Third-person shooter following two criminals on a violent journey.",
    releaseDate: "November 13, 2007",
    developer: "IO Interactive",
    publisher: "Square Enix",
    genres: ["Action", "Adventure", "Third-Person Shooter"],
    platforms: ["Windows"],
    featureEnabled: true,
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/1/13/Kane_and_Lynch_Dead_Men_Cover.jpg/300px-Kane_and_Lynch_Dead_Men_Cover.jpg",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Kane_and_Lynch:_Dead_Men",
    purchaseLink: "https://www.gog.com/en/game/kane_and_lynch_dead_men",
  },
  {
    id: "legend-of-the-galactic-heroes",
    title: "Legend of the Galactic Heroes",
    slug: "legend-of-the-galactic-heroes",
    activationType: "Legacy (5x5)",
    status: "supported",
    description: "Strategy game based on the anime series of the same name.",
    releaseDate: "October 16, 2008",
    developer: "MicroVision",
    publisher: "Bandai Namco Entertainment",
    genres: ["Strategy"],
    platforms: ["Windows"],
    featureEnabled: true,
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/2/29/Legend_of_the_Galactic_Heroes_cover.jpg/300px-Legend_of_the_Galactic_Heroes_cover.jpg",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Legend_of_the_Galactic_Heroes",
    downloadLink: "https://archive.org/download/LOGHPC/LOGHPC.zip",
    fileName: "Legend of the Galactic Heroes GFWL",
    virusTotalUrl:
      "https://www.virustotal.com/gui/url/2f0d524ca73923dda307b7c1931a4479156239fdb1574ea70f004de21f172042/detection",
    redditLink: "https://www.reddit.com/r/logh/",
  },
  {
    id: "lost-planet-2",
    title: "Lost Planet 2",
    slug: "lost-planet-2",
    activationType: "SSA",
    status: "unsupported",
    description: "Third-person shooter set on the hostile planet E.D.N. III.",
    releaseDate: "October 12, 2010",
    developer: "Capcom",
    publisher: "Capcom",
    genres: ["Action", "Adventure", "Third-Person Shooter"],
    platforms: ["Windows"],
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/8/88/Lost_Planet_2_cover.jpg/300px-Lost_Planet_2_cover.jpg",
    featureEnabled: true,
    purchaseLink: "https://store.steampowered.com/app/45750/Lost_Planet_2/",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Lost_Planet_2",
    downloadLink:
      "https://archive.org/download/lost-planet-2-gfwl/LostPlanet2_GFWL.rar",
    fileName: "Lost Planet 2 GFWL",
    virusTotalUrl:
      "https://www.virustotal.com/gui/url/c535f852268c0a41c60a13bc2499110606fe9207ea2006e1e65e43ed955cdd8e/detection",
    redditLink: "https://www.reddit.com/r/LostPlanet/",
  },
  {
    id: "lost-planet-extreme-condition",
    title: "Lost Planet: Extreme Condition Colonies Edition",
    slug: "lost-planet-extreme-condition",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "Enhanced version of the third-person shooter with additional content.",
    releaseDate: "June 26, 2007",
    developer: "Capcom",
    publisher: "Capcom",
    genres: ["Action", "Adventure", "Third-Person Shooter"],
    platforms: ["Windows"],
    featureEnabled: true,
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/0/00/Lost_Planet_Extreme_Condition_-_cover.png/300px-Lost_Planet_Extreme_Condition_-_cover.png",
    wikiLink:
      "https://www.pcgamingwiki.com/wiki/Lost_Planet:_Extreme_Condition",
    downloadLink:
      "https://archive.org/download/lost-planet-extreme-condition-colonies-gfwl/LostPlanet_ExtremeConditionColonies_GFWL.rar",
    fileName: "Lost Planet Extreme Condition GFWL",
    virusTotalUrl:
      "https://www.virustotal.com/gui/url/911ce546249cca47c35ee506c506942f5b2c6593409c35a1f6659fe813708e54/detection",
    redditLink: "https://www.reddit.com/r/LostPlanet/",
  },
  {
    id: "mahjong-tales",
    title: "Mahjong Tales: Ancient Wisdom",
    slug: "mahjong-tales",
    activationType: "SSA",
    status: "unsupported",
    description:
      "Tile-matching puzzle game based on the classic Chinese game Mahjong.",
    releaseDate: "March 7, 2007",
    developer: "Creat Studios",
    publisher: "Big Fish Games",
    genres: ["Puzzle"],
    platforms: ["Windows"],
    featureEnabled: true,
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/9/9c/Mahjong_Tales_-_Ancient_Wisdom_cover.jpg/300px-Mahjong_Tales_-_Ancient_Wisdom_cover.jpg",
    wikiLink: "https://www.pcgamingwiki.com/wiki/Mahjong_Tales:_Ancient_Wisdom",
  },
  {
    id: "microsoft-flight",
    title: "Microsoft Flight",
    slug: "microsoft-flight",
    activationType: "SSA",
    status: "unsupported",
    description: "Free-to-play flight simulator focusing on accessibility.",
    releaseDate: "February 29, 2012",
    developer: "Microsoft Studios Vancouver",
    publisher: "Microsoft Studios",
    genres: ["Simulation", "Flight", "Open World"],
    platforms: ["Windows"],
    imageUrl: "/games/Microsoft_Flight_cover_art.png",
    featureEnabled: true,
    downloadLink:
      "https://archive.org/download/gfwlivesetup_4d5308d2e0000001_dir_202504/gfwlivesetup_4d5308d2e0000001_DIR.exe",
    fileName: "Microsoft Flight (2012) Installer",
    virusTotalUrl:
      "https://www.virustotal.com/gui/file/c8582a16f4647365e0be04826442a77de257b9bb26bac610fc1fb74319a2548b",
    instructions: [
      "Install the GFWL Client before installing the game.",
      "When the installer 'fails' at the end, do not close it!",
      "Navigate to: *your user folder*\\AppData\\Local\\Microsoft\\GFWLive\\Downloads\\4d5308d2e0000001\\Content",
      "Within this folder, run Game.msi and install to a location of your choice",
      "When this install concludes, you can close any open installers",
      "When it asks for a product key, hit the X button to skip it",
    ],
    communityTips: [
      "If you do not have your xbox profile set up on GFWL on this PC yet, do so on another GFWL game.",
      "To sync achievements, open another GFWL game such as Halo 2",
    ],
  },
  {
    id: "mortal-kombat-arcade-kollection",
    title: "Mortal Kombat Arcade Kollection",
    slug: "mortal-kombat-arcade-kollection",
    activationType: "Legacy (Per-Title)",
    status: "testing",
    description: "Collection of the first three Mortal Kombat arcade games.",
    releaseDate: "",
    developer: "",
    publisher: "",
    genres: [],
    platforms: [],
    imageUrl: "",
  },
  {
    id: "ms-splosion-man",
    title: "Ms. Splosion Man",
    slug: "ms-splosion-man",
    activationType: "SSA",
    status: "unsupported",
    description:
      "Platform game where the main character navigates by exploding herself.",
    releaseDate: "",
    developer: "",
    publisher: "",
    genres: [],
    platforms: [],
    imageUrl: "",
  },
  {
    id: "operation-flashpoint-red-river",
    title: "Operation Flashpoint: Red River",
    slug: "operation-flashpoint-red-river",
    activationType: "SSA",
    status: "unsupported",
    description: "Tactical first-person shooter set in Tajikistan.",
    releaseDate: "April 21, 2011",
    developer: "Codemasters ",
    publisher: "Codemasters",
    genres: ["Action", "Adventure", "Third-Person Shooter"],
    platforms: ["Windows"],
    imageUrl:
      "https://thumbnails.pcgamingwiki.com/3/3e/Operation_Flashpoint_Red_River_cover.jpg/300px-Operation_Flashpoint_Red_River_cover.jpg",
    wikiLink:
      "https://www.pcgamingwiki.com/wiki/Operation_Flashpoint:_Red_River",
    featureEnabled: true,
    discordLink: "https://discord.gg/Z88NnTgpWU",
    downloadLink:
      "https://archive.org/download/operation-flashpoint-red-river/Operation%20Flashpoint%20Red%20River.7z",
    fileName: "Operation Flashpoint: Red River",
    virusTotalUrl:
      "https://www.virustotal.com/gui/url/c1fea79a8c0e1d56bdf6372964f88d713e542e40c180939ba5a5a02300be550b/detection",
    knownIssues: [
      "The game has some kind of a parity check - if the files of players don't match, someone's gonna get kicked.",
      "If playing the campaign or the base game FTE maps, anyone can play; if playing DLC FTE maps, only people with the DLC can play",
    ],
  },
  {
    id: "osmos",
    title: "Osmos",
    slug: "osmos",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "Ambient puzzle game where players absorb smaller cells to grow.",
    releaseDate: "",
    developer: "",
    publisher: "",
    genres: [],
    platforms: [],
    imageUrl: "",
  },
  {
    id: "red-faction-guerrilla",
    title: "Red Faction: Guerrilla",
    slug: "red-faction-guerrilla",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "Open-world third-person shooter with destructible environments on Mars.",
    releaseDate: "",
    developer: "",
    publisher: "",
    genres: [],
    platforms: [],
    imageUrl: "",
  },
  {
    id: "resident-evil-5",
    title: "Resident Evil 5",
    slug: "resident-evil-5",
    activationType: "Legacy (5x5)",
    status: "supported",
    description: "Third-person shooter and survival horror game set in Africa.",
    releaseDate: "September 15, 2009",
    developer: "Capcom",
    publisher: "Capcom",
    genres: ["Co-op", "Action", "Zombies"],
    platforms: ["Windows"],
    imageUrl: "",
    featureEnabled: true,
    purchaseLink: "https://store.steampowered.com/app/21690/Resident_Evil_5/",
  },
  {
    id: "resident-evil-operation-raccoon-city",
    title: "Resident Evil: Operation Raccoon City",
    slug: "resident-evil-operation-raccoon-city",
    activationType: "Legacy (Per-Title)",
    status: "testing",
    description:
      "Team-based third-person shooter set during the Raccoon City incident.",
    releaseDate: "May 18, 2012",
    developer: "Slant Six Games",
    publisher: "Capcom",
    genres: ["Action", "Co-op", "Zombies"],
    platforms: ["Windows"],
    imageUrl: "",
    featureEnabled: false,
    // purchaseLink:
    //   "https://store.steampowered.com/app/209100/Resident_Evil_Operation_Raccoon_City/",
  },
  {
    id: "rugby-league-live",
    title: "Rugby League Live",
    slug: "rugby-league-live",
    activationType: "Legacy (Per-Title)",
    status: "testing",
    description: "Rugby simulation game featuring teams from various leagues.",
    releaseDate: "",
    developer: "",
    publisher: "",
    genres: [],
    platforms: [],
    imageUrl: "",
  },
  {
    id: "section-8",
    title: "Section 8",
    slug: "section-8",
    activationType: "SSA",
    status: "unsupported",
    description:
      "Sci-fi first-person shooter with jetpacks and dynamic missions.",
    releaseDate: "",
    developer: "",
    publisher: "",
    genres: [],
    platforms: [],
    imageUrl: "",
    discordLink: "https://discord.gg/KwrKM36jAp",
  },
  {
    id: "section-8-prejudice",
    title: "Section 8: Prejudice",
    slug: "section-8-prejudice",
    activationType: "SSA",
    status: "unsupported",
    description: "Standalone expansion to Section 8 with enhanced gameplay.",
    releaseDate: "",
    developer: "",
    publisher: "",
    genres: [],
    platforms: [],
    imageUrl: "",
  },
  {
    id: "star-wars-the-clone-wars-republic-heroes",
    title: "Star Wars: The Clone Wars - Republic Heroes",
    slug: "star-wars-the-clone-wars-republic-heroes",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "Action-adventure game based on the Clone Wars animated series.",
    releaseDate: "",
    developer: "",
    publisher: "",
    genres: [],
    platforms: [],
    imageUrl: "",
  },
  {
    id: "stormrise",
    title: "Stormrise",
    slug: "stormrise",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "Real-time strategy game with a unique control system called Whip Select.",
    releaseDate: "",
    developer: "",
    publisher: "",
    genres: [],
    platforms: [],
    imageUrl: "",
  },
  {
    id: "street-fighter-4",
    title: "Street Fighter IV",
    slug: "street-fighter-4",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "2D fighting game with 3D graphics featuring classic and new characters.",
    releaseDate: "",
    developer: "",
    publisher: "",
    genres: [],
    platforms: [],
    imageUrl: "",
  },
  {
    id: "street-fighter-x-tekken",
    title: "Street Fighter X Tekken",
    slug: "street-fighter-x-tekken",
    activationType: "SSA",
    status: "unsupported",
    description:
      "Crossover fighting game combining characters from Street Fighter and Tekken.",
    releaseDate: "",
    developer: "",
    publisher: "",
    genres: [],
    platforms: [],
    imageUrl: "",
  },
  {
    id: "super-street-fighter-4-arcade-edition",
    title: "Super Street Fighter IV: Arcade Edition",
    slug: "super-street-fighter-4-arcade-edition",
    activationType: "SSA",
    status: "unsupported",
    description:
      "Enhanced version of Street Fighter IV with additional characters and balance changes.",
    releaseDate: "",
    developer: "",
    publisher: "",
    genres: [],
    platforms: [],
    imageUrl: "",
  },
  {
    id: "test-drive-ferrari-racing-legends",
    title: "Test Drive: Ferrari Racing Legends",
    slug: "test-drive-ferrari-racing-legends",
    activationType: "Legacy (Per-Title)",
    status: "testing",
    description:
      "Racing game featuring Ferrari cars from throughout the company's history.",
    releaseDate: "December 10, 2012",
    developer: "Slightly Mad Studios",
    publisher: "Evolved Games",
    genres: ["Racing"],
    platforms: ["Windows"],
    imageUrl:
      "https://upload.wikimedia.org/wikipedia/en/thumb/7/7c/Test_Drive_Ferrari_Racing_Legends_cover.png/250px-Test_Drive_Ferrari_Racing_Legends_cover.png",
    featureEnabled: true,
    // downloadLink:
    //   "https://archive.org/download/test-drive-ferrari-racing-legends/Test%20Drive%20Ferrari%20Racing%20Legends.rar",
    fileName: "Test Drive: Ferrari Racing Legends (2012) Installer",
    virusTotalUrl:
      "https://www.virustotal.com/gui/url/252fd5af5911ecea89cb0a39bf014e347376f7d63c50ddf112620536b52e7a00/details",
    purchaseLink:
      "https://store.steampowered.com/app/211970/Test_Drive_Ferrari_Racing_Legends/",
  },
  {
    id: "the-club",
    title: "The Club",
    slug: "the-club",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "The Club is a new breed of third-person shooter, combining fast-paced run and gun gameplay, destructive environments, and lethal weapons.",
    releaseDate: "February 20, 2008",
    developer: "Bizarre Creations",
    publisher: "SEGA",
    genres: ["Action", "Arcade", "Third-Person Shooter"],
    platforms: ["Windows", "Xbox 360"],
    imageUrl: "/games/the_club_art.jpg",
    featureEnabled: true,
    discordLink: "https://discord.gg/rpBXqdDf6m",
    downloadLink: "https://archive.org/details/the-club-repack-tn",
    virusTotalUrl:
      "https://www.virustotal.com/gui/url/dffe0adee00b1989054cddbd9aaa4a598849ecc248c7241733b90f3c95bfad17/details",
    purchaseLink: "https://store.steampowered.com/app/10460/The_Club/",
  },
  {
    id: "toy-soldiers",
    title: "Toy Soldiers",
    slug: "toy-soldiers",
    activationType: "SSA",
    status: "unsupported",
    description: "Tower defense game set in a World War I diorama.",
    releaseDate: "",
    developer: "",
    publisher: "",
    genres: [],
    platforms: [],
    imageUrl: "",
  },
  {
    id: "tron-evolution",
    title: "Tron: Evolution",
    slug: "tron-evolution",
    activationType: "Legacy (Per-Title)",
    status: "testing",
    description:
      "Third-person action game set between the original Tron film and Tron: Legacy.",
    releaseDate: "",
    developer: "",
    publisher: "",
    genres: [],
    platforms: [],
    imageUrl: "",
  },
  {
    id: "universe-at-war-earth-assault",
    title: "Universe at War: Earth Assault",
    slug: "universe-at-war-earth-assault",
    activationType: "Legacy (5x5)",
    status: "supported",
    featureEnabled: true,
    description:
      "Real-time strategy game featuring three unique alien factions battling on Earth.",
    releaseDate: "",
    developer: "",
    publisher: "",
    genres: [],
    platforms: [],
    imageUrl: "/games/universe_at_war.jpg",
    downloadLink:
      "https://drive.google.com/drive/folders/167UET84ZWXrMd9zpxEYiQWTQZexCGZfT?usp=sharing",
    fileName: "Universe at War Launcher",
    virusTotalUrl:
      "https://www.virustotal.com/gui/url/b980531267df244a5fc5ac802ff867cf3845449404272b42804c8ef30aa3c164/details",
    discordLink: "https://discord.gg/bCyw3cPvq8",
    redditLink: "https://www.reddit.com/r/UniverseAtWar/",
    gogDreamlistLink:
      "https://www.gog.com/dreamlist/game/universe-at-war-earth-assault",
  },
  {
    id: "vancouver-2010",
    title: "Vancouver 2010",
    slug: "vancouver-2010",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "Official video game of the 2010 Winter Olympics in Vancouver.",
    releaseDate: "",
    developer: "",
    publisher: "",
    genres: [],
    platforms: [],
    imageUrl: "",
  },
  {
    id: "virtua-tennis-4",
    title: "Virtua Tennis 4",
    slug: "virtua-tennis-4",
    activationType: "SSA",
    status: "unsupported",
    description:
      "Tennis simulation game featuring professional players and various game modes.",
    releaseDate: "",
    developer: "",
    publisher: "",
    genres: [],
    platforms: [],
    imageUrl: "",
  },
  {
    id: "viva-pinata",
    title: "Viva Piñata",
    slug: "viva-pinata",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "Simulation game where players create and maintain a garden to attract piñata creatures.",
    releaseDate: "",
    developer: "",
    publisher: "",
    genres: [],
    platforms: [],
    imageUrl: "",
  },
  {
    id: "warhammer-40000-dawn-of-war-2",
    title: "Warhammer 40,000: Dawn of War II",
    slug: "warhammer-40000-dawn-of-war-2",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "Real-time strategy game set in the Warhammer 40,000 universe with RPG elements.",
    releaseDate: "",
    developer: "",
    publisher: "",
    genres: [],
    platforms: [],
    imageUrl: "",
  },
  {
    id: "wheres-waldo-the-fantastic-journey",
    title: "Where's Waldo? The Fantastic Journey",
    slug: "wheres-waldo-the-fantastic-journey",
    activationType: "SSA",
    status: "unsupported",
    description:
      "Hidden object game based on the popular children's book series.",
    releaseDate: "",
    developer: "",
    publisher: "",
    genres: [],
    platforms: [],
    imageUrl: "",
  },
  {
    id: "world-of-goo",
    title: "World of Goo",
    slug: "world-of-goo",
    activationType: "Legacy (5x5)",
    status: "supported",
    description:
      "Physics-based puzzle game where players build structures using balls of goo.",
    releaseDate: "",
    developer: "",
    publisher: "",
    genres: [],
    platforms: [],
    imageUrl: "",
  },
];
