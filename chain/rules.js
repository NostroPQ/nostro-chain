// The numbers every node must agree on. Changing one makes a different blockchain. Works in a browser too.
import { sha256 } from '../vendor/hashes/sha2.js';

export const COIN = 100_000_000n; // the smallest unit is 1 / 100,000,000 of a coin
export const REWARD = 10n * COIN; // the testnet's reward, every block: for testing only
export const REWARD_WAIT = 20; // blocks before a mining reward can be spent
export const MAX_BLOCK_SIZE = 1_000_000; // bytes
export const MEDIAN_BLOCKS = 11; // a block must be later than the middle of this many
export const MAX_AHEAD = 10 * 60; // seconds a block's time may be ahead of the clock
export const DIFFICULTY_BLOCKS = 90; // mining difficulty follows the speed of this many blocks
export const SCRYPT = { N: 4096, r: 8, p: 1 };

// The lowest fee a node takes is priced by size: 0.0001 coins for each 1,000 bytes, rounded up to a whole unit.
// Every fee goes to the miner, and nothing is burned. Not a rule of blocks: it only keeps each node's queue fair.
export const FEE_PER_KB = 10_000n;
export const minFee = size => (BigInt(size) * FEE_PER_KB + 999n) / 1000n;

// Mining rewards. `first` halves every `halving` blocks (never, if 0). Once the halved reward would be below
// `tail`, every block pays `tail` forever.
export const FLAT_REWARD = { first: REWARD, halving: 0, tail: 0n }; // the testnet: 10 coins a block, always
// Mainnet, decided 5 December 2026: about 500 million coins from halvings every 4 years of 60-second blocks, then a
// tail of 2 coins a block (about 1 million a year). The halvings reach 2 coins in their seventh era, after about
// 492 million coins, and the tail takes over there. 118.91171993 coins = 500 million / (2 x 2,102,400).
export const MAINNET_REWARD = { first: 500_000_000n * COIN / (2n * 2_102_400n), halving: 2_102_400, tail: 2n * COIN };

export function rewardAt({ reward = FLAT_REWARD }, height) {
  if (height < 1) return 0n;
  if (!reward.halving) return reward.first;
  const era = Math.floor((height - 1) / reward.halving);
  const halved = era >= 64 ? 0n : reward.first >> BigInt(era);
  return halved < reward.tail ? reward.tail : halved;
}

// Every reward from block 1 to `height`, worked out one halving era at a time.
export function mined(network, height) {
  const { halving } = network.reward ?? FLAT_REWARD;
  if (!halving) return rewardAt(network, 1) * BigInt(Math.max(0, height));
  let total = 0n;
  for (let start = 1; start <= height; start += halving) total += rewardAt(network, start) * BigInt(Math.min(halving, height - start + 1));
  return total;
}

// `startWork` is how many tries a block takes at first, on average. It never gets easier than that.
// `port` and `api` are where a node listens unless told otherwise. They aren't rules: nodes may use any port.
// `maxReorg`: a node never rewrites more than this many of its own blocks, even for a branch with more work. This
// stops a private miner from reversing a payment with that many blocks on top. The cost: if the network splits for
// longer than this, the sides don't join by themselves, and node operators must choose one (delete the other's data).
// The limit only applies once the node has caught up (`synced`), so a new node can't be locked onto a short fake
// chain from the start: its newest block must be less than `syncedAge` seconds old and its chain must have at least
// `minWork` (raised in later versions, like a checkpoint, as the real chain grows). A node that had no other node to
// talk to for a while doesn't count as caught up either, until it has caught up with them again (peers.js).
// `pauseAlone`: miners stop while their node has no other node to talk to, so they don't build a branch of their own.
// `checkpoints`: blocks every node of this version agrees on, as { height: id }. A node never takes another block at
// one of these heights, and never leaves a checkpoint block it has, however much work another branch shows. So the
// chain up to the newest checkpoint can't be rewritten by anyone, also not for a node that is new or was cut off.
// They are not part of the genesis: a later version adds newer ones as the chain grows.
const network = (title, name, blockSeconds, startWork, startTime, { port = 4300, api = 4310, reward = FLAT_REWARD, maxReorg = 6, syncedAge = 24 * 60 * 60, minWork = 0n, pauseAlone = false, checkpoints = {}, seed = false } = {}) => ({
  title, // for people
  name, // part of every signature
  blockSeconds,
  easiest: 2n ** 256n / startWork - 1n,
  startTime, // no block can be older than this
  port,
  api,
  reward,
  maxReorg,
  syncedAge,
  minWork,
  pauseAlone,
  seed, // this node is the network's seed: it counts as caught up even with no other node to talk to
  checkpoints,
});

const START = Date.UTC(2026, 11, 3) / 1000;

// The genesis id commits to every consensus setting of the network, so two networks that differ in any of them
// can't share a genesis, and nothing signed on one is valid on the other.
export function genesisFor({ name, blockSeconds, easiest, startTime, reward = FLAT_REWARD }) {
  const settings = `Nostro genesis v1\n${name}\n${blockSeconds}\n${easiest}\n${startTime}\n${reward.first}\n${reward.halving}\n${reward.tail}`;
  return Array.from(sha256(new TextEncoder().encode(settings)), byte => byte.toString(16).padStart(2, '0')).join('');
}

// How long a payment stays valid by default: about a day of blocks. After that it can't go into any block.
export const expiryFrom = (network, height) => height + Math.ceil((24 * 60 * 60) / network.blockSeconds);

// The Nostro testnet starts from its own genesis: nothing here is shared with any other chain, so no checkpoints yet.
const NOSTRO_START = Date.UTC(2026, 11, 8) / 1000;

export const NETWORKS = {
  testnet: network('Nostro testnet', 'nostro-testnet-1', 60, 100n, NOSTRO_START, { seed: true }), // our own test network, started on 8 December 2026
  local: network('Nostro on this computer', 'nostro-local', 5, 100n, START), // quick blocks, for trying it on one computer
  instant: network('Nostro test', 'nostro-instant', 60, 1n, START), // for the automatic tests
};

for (const network of Object.values(NETWORKS)) network.genesis = genesisFor(network);

// The genesis id of a network, also when only its name is known (as in the wallet and explorer).
export function genesisOf(network) {
  if (network.genesis) return network.genesis;
  const known = Object.values(NETWORKS).find(({ name }) => name === network.name);
  if (!known) throw new Error(`Unknown network: ${network.name}.`);
  return known.genesis;
}
