# Molecule Heist — V2

A responsive, static chemistry card-game playtest. Open index.html locally or use GitHub Pages from main / root. No build step.

Modes: strategic or casual computer; local two-player; online host/join with a shareable room code using PeerJS 1.5.5 and its public signalling service. Peer-to-peer connectivity depends on browser/network and is not guaranteed; local modes do not depend on it. Host owns game state and checks actions. No accounts, persistent server, or ranked matchmaking.

Take one element, optionally trade once, spend one power, claim one contract, end turn. First to 10 or 15 points. Powers and rarity are game mechanics, not literal chemistry. Formulas represent atom counts/formula-unit ratios. All element inventory is public.

Engine smoke-tested with 150 simulated matches and checks for card conservation, legal bot moves and unique contracts. Online network/browser integration still needs live playtesting. Game balance is experimental.

Previous Seafood Spy site remains recoverable in the previous Git commit.
