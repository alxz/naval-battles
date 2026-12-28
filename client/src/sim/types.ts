// Plain data types for the simulation. Everything here is JSON-serializable.
// Units: game metres, seconds. x east, y south.
// Angles carry their unit in the name (plan D34): ...Rad = sim radians, 0 = east, clockwise.
// Game metres: ship sizes and speeds are about 2x real, so the fight fits on the screen (plan D26).
//
// AUD-3: this file is a barrel: it only passes on the types of the folder `types/`, so every `import ... from './types'` goes on working.
// A new type goes into the file of its topic.
export * from './types/ship'; // the ship: her class, her state, how she sails, damage and repair
export * from './types/guns'; // guns, balls and shore batteries
export * from './types/sight'; // what a lookout sees, and the fog
export * from './types/sea'; // the sea: wind, islands, weather, finds
export * from './types/treasure'; // treasure maps and secret places
export * from './types/legends'; // light legends: the whirlpool, the kraken, the ghost and the Dutchman
export * from './types/aboard'; // FUN-1: incidents on board, the dice of the crew
export * from './types/myths'; // FUN-2: the sirens, St Elmo's fire
export * from './types/economy'; // the money of the ports, caravans' pay
export * from './types/town'; // the town: jobs of the board and rumours of the tavern
export * from './types/village'; // villages: their guns, tolls, landings and storms
export * from './types/boarding'; // boarding, surrender, prizes and lifeboats
export * from './types/report'; // LOG-1: the report of one fight for people
export * from './types/bot'; // the bots and their numbers
export * from './types/orders'; // standing orders, routes and the helmsman
export * from './types/events'; // what happened during one step
export * from './types/commands'; // what the player or a bot may do
export * from './types/told'; // NET-1: what a LAN host tells one captain
export * from './types/world'; // the world: everything above together; the arena, the captains, LAN
