import type { GameConfig } from './types.js';

export const AVATAR_OPTIONS = [
  '⚡', '🦸', '🦊', '🐉', '👾', '🦁', '🎭', '🚀', '🔮', '👑', '🐺', '🦉',
];

export const PLAYER_COLORS = [
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#f59e0b', // amber
  '#10b981', // emerald
  '#3b82f6', // blue
  '#ef4444', // red
  '#a855f7', // purple
];

export function createSuperheroTemplate(): GameConfig {
  return {
    mode: 'superhero',
    title: 'Superhero Builder',
    description:
      'Compete in live auctions to assemble your ultimate superhero. Every superpower shapes your hero’s identity, combat style, and legend.',
    themeContext:
      'Each player starts with an equal reserve of Power Credits. Bid strategically to claim signature abilities and forge a one-of-a-kind hero.',
    collectionLabel: 'Superhero Profile',
    currencyName: 'Power Credits',
    currencySymbol: '⚡',
    startingCurrency: 1000,
    auctionDurationSec: 25,
    antiSnipeSec: 5,
    minBidIncrement: 10,
    items: [
      {
        id: 'super-strength',
        name: 'Super Strength',
        description:
          'Channel titanic physical force capable of shattering reinforced steel, lifting skyscrapers, and delivering seismic shockwaves.',
        category: 'Physical',
        startingBid: 60,
        emoji: '💪',
        accentColor: '#ef4444',
        attributes: [
          { label: 'Tier', value: 'A-Class' },
          { label: 'Role', value: 'Vanguard' },
          { label: 'Synergy', value: 'Invulnerability' },
        ],
      },
      {
        id: 'flight',
        name: 'Flight',
        description:
          'Soar effortlessly above skylines at supersonic altitude with pinpoint aerial agility and zero-gravity mastery.',
        category: 'Mobility',
        startingBid: 50,
        emoji: '🦅',
        accentColor: '#38bdf8',
        attributes: [
          { label: 'Tier', value: 'A-Class' },
          { label: 'Role', value: 'Aerial' },
          { label: 'Synergy', value: 'Energy Manipulation' },
        ],
      },
      {
        id: 'invisibility',
        name: 'Invisibility',
        description:
          'Bend light waves around your silhouette to vanish completely from sight, cameras, and thermal sensors.',
        category: 'Stealth',
        startingBid: 50,
        emoji: '👻',
        accentColor: '#94a3b8',
        attributes: [
          { label: 'Tier', value: 'B-Class' },
          { label: 'Role', value: 'Infiltrator' },
          { label: 'Synergy', value: 'Teleportation' },
        ],
      },
      {
        id: 'teleportation',
        name: 'Teleportation',
        description:
          'Fold space in an instant to blink across battlefields, bypass any fortress, or rescue allies from impossible odds.',
        category: 'Mobility',
        startingBid: 80,
        emoji: '🌀',
        accentColor: '#a855f7',
        attributes: [
          { label: 'Tier', value: 'S-Class' },
          { label: 'Role', value: 'Tactician' },
          { label: 'Synergy', value: 'Time Manipulation' },
        ],
      },
      {
        id: 'super-speed',
        name: 'Super Speed',
        description:
          'Move faster than the human eye can track, perceive the world in slow motion, and outpace projectiles mid-air.',
        category: 'Mobility',
        startingBid: 80,
        emoji: '⚡',
        accentColor: '#facc15',
        attributes: [
          { label: 'Tier', value: 'S-Class' },
          { label: 'Role', value: 'Striker' },
          { label: 'Synergy', value: 'Regeneration' },
        ],
      },
      {
        id: 'regeneration',
        name: 'Regeneration',
        description:
          'Rapidly mend cellular damage, shrug off exhaustion, and recover from catastrophic hits in seconds.',
        category: 'Defense',
        startingBid: 60,
        emoji: '🧬',
        accentColor: '#10b981',
        attributes: [
          { label: 'Tier', value: 'A-Class' },
          { label: 'Role', value: 'Survivor' },
          { label: 'Synergy', value: 'Super Strength' },
        ],
      },
      {
        id: 'telekinesis',
        name: 'Telekinesis',
        description:
          'Command matter with pure thought—hurl vehicles, weave force barriers, and disarm opponents from afar.',
        category: 'Psionic',
        startingBid: 70,
        emoji: '🧠',
        accentColor: '#ec4899',
        attributes: [
          { label: 'Tier', value: 'A-Class' },
          { label: 'Role', value: 'Controller' },
          { label: 'Synergy', value: 'Mind Control' },
        ],
      },
      {
        id: 'mind-control',
        name: 'Mind Control',
        description:
          'Project persuasive psychic resonance to read intent, cloud perception, and turn rivals into temporary allies.',
        category: 'Psionic',
        startingBid: 90,
        emoji: '👁️',
        accentColor: '#d946ef',
        attributes: [
          { label: 'Tier', value: 'S-Class' },
          { label: 'Role', value: 'Mastermind' },
          { label: 'Synergy', value: 'Invisibility' },
        ],
      },
      {
        id: 'time-manipulation',
        name: 'Time Manipulation',
        description:
          'Slow, freeze, or rewind localized moments in time to rewrite mistakes and seize decisive openings.',
        category: 'Cosmic',
        startingBid: 120,
        emoji: '⏳',
        accentColor: '#f59e0b',
        attributes: [
          { label: 'Tier', value: 'Omega' },
          { label: 'Role', value: 'Chronomancer' },
          { label: 'Synergy', value: 'Teleportation' },
        ],
      },
      {
        id: 'energy-manipulation',
        name: 'Energy Manipulation',
        description:
          'Absorb, redirect, and unleash concentrated plasma arcs, kinetic blasts, and radiant shields at will.',
        category: 'Elemental',
        startingBid: 70,
        emoji: '💥',
        accentColor: '#06b6d4',
        attributes: [
          { label: 'Tier', value: 'A-Class' },
          { label: 'Role', value: 'Blaster' },
          { label: 'Synergy', value: 'Flight' },
        ],
      },
      {
        id: 'invulnerability',
        name: 'Invulnerability',
        description:
          'An unyielding physical aura that deflects blades, explosions, and extreme environments without a scratch.',
        category: 'Defense',
        startingBid: 80,
        emoji: '🛡️',
        accentColor: '#3b82f6',
        attributes: [
          { label: 'Tier', value: 'S-Class' },
          { label: 'Role', value: 'Juggernaut' },
          { label: 'Synergy', value: 'Super Strength' },
        ],
      },
      {
        id: 'shape-shifting',
        name: 'Shape-Shifting',
        description:
          'Restructure your form on demand—mimic anyone, grow wings or armor, and adapt to every conceivable threat.',
        category: 'Utility',
        startingBid: 60,
        emoji: '🎭',
        accentColor: '#14b8a6',
        attributes: [
          { label: 'Tier', value: 'A-Class' },
          { label: 'Role', value: 'Wildcard' },
          { label: 'Synergy', value: 'Invisibility' },
        ],
      },
    ],
  };
}

export function createSuperheroesCivilWarTemplate(): GameConfig {
  return {
    mode: 'custom',
    title: 'Superheroes Civil War',
    description:
      'Marvel and DC collide in a crossover auction. Draft iconic heroes and villains, weigh their powers and tactics, and build the strongest roster for your side.',
    themeContext:
      'A Marvel-versus-DC crossover draft. Character starting bids reflect their abilities, equipment, influence, and battlefield impact. Build a balanced roster without spending your whole budget on one powerhouse.',
    collectionLabel: 'Civil War Roster',
    currencyName: 'Dollars',
    currencySymbol: '$',
    startingCurrency: 1000,
    auctionDurationSec: 25,
    antiSnipeSec: 5,
    minBidIncrement: 10,
    items: [
      {
        id: 'civil-war-iron-man', name: 'Iron Man', category: 'Marvel · Hero', startingBid: 115, emoji: '🤖', accentColor: '#ef4444',
        description: 'A brilliant engineer in a high-tech powered suit, equipped with flight, precision weapons, and rapid tactical analysis.',
        attributes: [{ label: 'Class', value: 'S-Tier Tech' }, { label: 'Signature', value: 'Powered Armor' }, { label: 'Strength', value: 'Versatility' }],
      },
      {
        id: 'civil-war-captain-america', name: 'Captain America', category: 'Marvel · Hero', startingBid: 100, emoji: '🛡️', accentColor: '#3b82f6',
        description: 'An enhanced super-soldier and exceptional field commander whose indestructible shield turns defense into offense.',
        attributes: [{ label: 'Class', value: 'A-Tier' }, { label: 'Signature', value: 'Vibranium Shield' }, { label: 'Strength', value: 'Leadership' }],
      },
      {
        id: 'civil-war-thor', name: 'Thor', category: 'Marvel · Hero', startingBid: 145, emoji: '⚡', accentColor: '#38bdf8',
        description: 'An Asgardian powerhouse who commands lightning and wields Mjolnir, with immense strength and combat experience.',
        attributes: [{ label: 'Class', value: 'S-Tier Cosmic' }, { label: 'Signature', value: 'Storm Control' }, { label: 'Strength', value: 'Power' }],
      },
      {
        id: 'civil-war-spider-man', name: 'Spider-Man', category: 'Marvel · Hero', startingBid: 100, emoji: '🕷️', accentColor: '#ef4444',
        description: 'A quick-thinking web-slinger with superhuman agility, wall-crawling, and a danger-sensing Spider-Sense.',
        attributes: [{ label: 'Class', value: 'A-Tier' }, { label: 'Signature', value: 'Spider-Sense' }, { label: 'Strength', value: 'Agility' }],
      },
      {
        id: 'civil-war-black-panther', name: 'Black Panther', category: 'Marvel · Hero', startingBid: 110, emoji: '🐈‍⬛', accentColor: '#8b5cf6',
        description: 'A master tactician and fighter whose vibranium suit absorbs and redirects energy, backed by Wakandan technology.',
        attributes: [{ label: 'Class', value: 'A-Tier' }, { label: 'Signature', value: 'Vibranium Suit' }, { label: 'Strength', value: 'Tactics' }],
      },
      {
        id: 'civil-war-doctor-strange', name: 'Doctor Strange', category: 'Marvel · Hero', startingBid: 135, emoji: '🔮', accentColor: '#f59e0b',
        description: 'A sorcerer who bends space with portals, shields, and mystic spells, giving his team reach and control.',
        attributes: [{ label: 'Class', value: 'S-Tier Mystic' }, { label: 'Signature', value: 'Portals' }, { label: 'Strength', value: 'Control' }],
      },
      {
        id: 'civil-war-scarlet-witch', name: 'Scarlet Witch', category: 'Marvel · Hero', startingBid: 140, emoji: '🪄', accentColor: '#ec4899',
        description: 'A formidable wielder of chaos magic, able to unleash powerful energy and reshape the flow of a battle.',
        attributes: [{ label: 'Class', value: 'S-Tier Mystic' }, { label: 'Signature', value: 'Chaos Magic' }, { label: 'Strength', value: 'Raw Power' }],
      },
      {
        id: 'civil-war-thanos', name: 'Thanos', category: 'Marvel · Villain', startingBid: 150, emoji: '💎', accentColor: '#a855f7',
        description: 'A powerful strategist and Titan with immense strength; his Infinity Gauntlet can turn a single bid into a game-changing pick.',
        attributes: [{ label: 'Class', value: 'S-Tier Cosmic' }, { label: 'Signature', value: 'Infinity Gauntlet' }, { label: 'Strength', value: 'Dominance' }],
      },
      {
        id: 'civil-war-loki', name: 'Loki', category: 'Marvel · Villain', startingBid: 105, emoji: '🐍', accentColor: '#10b981',
        description: 'A master of illusion and sorcery who relies on deception, clever schemes, and unpredictable magic.',
        attributes: [{ label: 'Class', value: 'A-Tier Mystic' }, { label: 'Signature', value: 'Illusions' }, { label: 'Strength', value: 'Deception' }],
      },
      {
        id: 'civil-war-superman', name: 'Superman', category: 'DC · Hero', startingBid: 150, emoji: '☀️', accentColor: '#3b82f6',
        description: 'A flying powerhouse with super strength, speed, and near-invulnerability, balanced by a strong moral compass.',
        attributes: [{ label: 'Class', value: 'S-Tier Powerhouse' }, { label: 'Signature', value: 'Heat Vision' }, { label: 'Strength', value: 'Durability' }],
      },
      {
        id: 'civil-war-batman', name: 'Batman', category: 'DC · Hero', startingBid: 115, emoji: '🦇', accentColor: '#64748b',
        description: 'A peak human detective and planner with specialized gadgets, stealth, and a contingency for almost any opponent.',
        attributes: [{ label: 'Class', value: 'A-Tier Tactician' }, { label: 'Signature', value: 'Gadgets' }, { label: 'Strength', value: 'Preparation' }],
      },
      {
        id: 'civil-war-wonder-woman', name: 'Wonder Woman', category: 'DC · Hero', startingBid: 130, emoji: '⚔️', accentColor: '#f59e0b',
        description: 'An Amazon champion with superhuman strength, elite combat skill, and iconic weapons including the Lasso of Truth.',
        attributes: [{ label: 'Class', value: 'S-Tier Warrior' }, { label: 'Signature', value: 'Lasso of Truth' }, { label: 'Strength', value: 'Combat Skill' }],
      },
      {
        id: 'civil-war-flash', name: 'The Flash', category: 'DC · Hero', startingBid: 135, emoji: '⚡', accentColor: '#ef4444',
        description: 'A speedster who can cross a battlefield in moments, react at superhuman speed, and rescue allies before danger lands.',
        attributes: [{ label: 'Class', value: 'S-Tier Speedster' }, { label: 'Signature', value: 'Super Speed' }, { label: 'Strength', value: 'Initiative' }],
      },
      {
        id: 'civil-war-joker', name: 'Joker', category: 'DC · Villain', startingBid: 85, emoji: '🃏', accentColor: '#a855f7',
        description: 'An unpredictable criminal mastermind who weaponizes misdirection, traps, and psychological pressure.',
        attributes: [{ label: 'Class', value: 'A-Tier Wildcard' }, { label: 'Signature', value: 'Unpredictability' }, { label: 'Strength', value: 'Mind Games' }],
      },
      {
        id: 'civil-war-lex-luthor', name: 'Lex Luthor', category: 'DC · Villain', startingBid: 105, emoji: '🧠', accentColor: '#10b981',
        description: 'A ruthless genius with vast resources, advanced technology, and a strategic mind focused on exploiting weaknesses.',
        attributes: [{ label: 'Class', value: 'A-Tier Strategist' }, { label: 'Signature', value: 'LexCorp Tech' }, { label: 'Strength', value: 'Resources' }],
      },
      {
        id: 'civil-war-darkseid', name: 'Darkseid', category: 'DC · Villain', startingBid: 150, emoji: '🌌', accentColor: '#64748b',
        description: 'A cosmic tyrant with immense strength and Omega Beams, commanding forces that threaten entire worlds.',
        attributes: [{ label: 'Class', value: 'S-Tier Cosmic' }, { label: 'Signature', value: 'Omega Beams' }, { label: 'Strength', value: 'Conquest' }],
      },
    ],
  };
}

export function createDefaultCustomTemplate(): GameConfig {
  return {
    mode: 'custom',
    title: 'My Custom Auction Night',
    description:
      'A custom multiplayer auction game crafted for tonight’s crew.',
    themeContext:
      'Bid with your starting currency to build your unique collection. Every item shapes your final outcome!',
    collectionLabel: 'Player Collection',
    currencyName: 'Coins',
    currencySymbol: '🪙',
    startingCurrency: 1000,
    auctionDurationSec: 25,
    antiSnipeSec: 5,
    minBidIncrement: 10,
    items: [
      {
        id: 'custom-1',
        name: 'Golden Compass',
        description: 'Points toward the rarest opportunities on the map.',
        category: 'Relic',
        startingBid: 50,
        emoji: '🧭',
        accentColor: '#f59e0b',
        attributes: [
          { label: 'Rarity', value: 'Rare' },
          { label: 'Bonus', value: '+2 Navigation' },
        ],
      },
      {
        id: 'custom-2',
        name: 'Starlight Cloak',
        description: 'Woven from midnight silk to conceal its bearer.',
        category: 'Gear',
        startingBid: 60,
        emoji: '🧥',
        accentColor: '#8b5cf6',
        attributes: [
          { label: 'Rarity', value: 'Epic' },
          { label: 'Bonus', value: '+3 Stealth' },
        ],
      },
      {
        id: 'custom-3',
        name: 'Chrono Lantern',
        description: 'Illuminates hidden paths and ancient inscriptions.',
        category: 'Artifact',
        startingBid: 75,
        emoji: '🏮',
        accentColor: '#ec4899',
        attributes: [
          { label: 'Rarity', value: 'Legendary' },
          { label: 'Bonus', value: '+4 Insight' },
        ],
      },
    ],
  };
}
