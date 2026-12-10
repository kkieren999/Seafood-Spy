# Molecule Heist — Phase 1 / build 2.1

Static GitHub Pages site. Home, mode selection, private friend lobby (ready/start), arena, match results and match history are separate client-side views. No account needed.

Modes: computer (casual/strategic), local two-player, online peer-to-peer (PeerJS public signalling; may fail on restrictive networks). Online host controls game state; not a secure competitive server.

Gameplay mechanics unchanged from V2. Full action timeline recorded for successful actions including timestamps, actor, selected element, contract, before/after market, labs and scores. Saved in localStorage on each accepted action; host timeline is shared with the guest. Includes completed and partial matches, max 50 records, optional feedback, JSON export and clear history. No remote analytics or personal accounts. Action gaps include waiting/network and do not measure thinking alone. Closing a tab can leave an in-progress record. Browser storage may fail, so export before leaving.

Rules and data: element powers are fictional, formula-unit ratios are not reaction procedures. Open index.html from a local static server or GitHub Pages. No build required.

Testing: engine simulations and UI smoke checks; live two-device online testing remains necessary.
