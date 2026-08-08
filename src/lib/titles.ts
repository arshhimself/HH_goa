/** Deterministic builder titles. Same name + stack always yields the same
 *  title, so it reads as assigned rather than rolled. Renders instantly; the
 *  AI route may replace it a beat later, and may also fail without anyone
 *  noticing. */

const POOLS: { match: RegExp; titles: string[] }[] = [
  {
    match: /solidity|evm|smart ?contract|foundry|hardhat|solana|anchor|move|sui|aptos|cairo|starknet/i,
    titles: [
      "Contract Whisperer",
      "Mainnet Deployer",
      "Gas Golf Champion",
      "Reentrancy Hunter",
      "Block Time Believer",
      "Testnet Survivor",
      "Onchain Maximalist",
      "Audit Trail Blazer",
    ],
  },
  {
    match: /\bai\b|\bml\b|llm|agent|pytorch|tensor|diffusion|rag|langchain|prompt|inference|gpu/i,
    titles: [
      "Context Window Bender",
      "Latency Assassin",
      "Eval Set Purist",
      "Token Budget Hawk",
      "Hallucination Wrangler",
      "Embedding Cartographer",
      "Fine-Tune Fiend",
      "Agent Loop Architect",
    ],
  },
  {
    match: /react|next|frontend|front-end|svelte|vue|tailwind|css|ui|ux|figma|design|motion/i,
    titles: [
      "Pixel Perfectionist",
      "Layout Shift Slayer",
      "Sixty Frames Purist",
      "Whitespace Defender",
      "Interaction Smith",
      "Design Token Keeper",
      "Empty State Poet",
      "Kerning Vigilante",
    ],
  },
  {
    match: /backend|golang|\bgo\b|rust|node|api|postgres|redis|kafka|infra|devops|kubernetes|docker|aws/i,
    titles: [
      "P99 Tail Chaser",
      "Idempotency Zealot",
      "Migration Runner",
      "Queue Depth Watcher",
      "Cold Start Killer",
      "Uptime Custodian",
      "Schema Diplomat",
      "Race Condition Medic",
    ],
  },
  {
    match: /ios|android|swift|kotlin|flutter|react ?native|mobile|expo/i,
    titles: [
      "Thumb Zone Tactician",
      "Battery Budget Realist",
      "Offline First Loyalist",
      "Gesture Choreographer",
      "App Store Veteran",
      "Notch Negotiator",
    ],
  },
  {
    match: /growth|marketing|community|content|bd|sales|founder|product|pm|ops/i,
    titles: [
      "Narrative Engineer",
      "Funnel Archaeologist",
      "Cold Open Closer",
      "Retention Realist",
      "Distribution Hacker",
      "Roadmap Referee",
      "Signal Amplifier",
    ],
  },
];

const GENERIC = [
  "Ship Or Sink",
  "Midnight Committer",
  "Scope Creep Resistor",
  "Demo Day Regular",
  "Rubber Duck Confidant",
  "Merge Conflict Diplomat",
  "Last Commit Standing",
  "Coffee Driven Developer",
  "Weekend Build Addict",
  "Bug Report Optimist",
];

/** FNV-1a. Small, stable across engines — matters because the serial-free
 *  title has to be reproducible on the share page too. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function deterministicTitle(name: string, stack: string, role: string): string {
  const haystack = `${stack} ${role}`;
  const pool = POOLS.find((p) => p.match.test(haystack))?.titles ?? GENERIC;
  const seed = hash(`${name.trim().toLowerCase()}|${haystack.trim().toLowerCase()}`);
  return pool[seed % pool.length];
}

/** Used by the reroll button — walks the same pool so it still feels curated. */
export function rerollTitle(
  name: string,
  stack: string,
  role: string,
  step: number,
): string {
  const haystack = `${stack} ${role}`;
  const pool = POOLS.find((p) => p.match.test(haystack))?.titles ?? GENERIC;
  const seed = hash(`${name.trim().toLowerCase()}|${haystack.trim().toLowerCase()}`);
  return pool[(seed + step) % pool.length];
}
