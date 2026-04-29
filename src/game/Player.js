import { ENGY_PER_TURN, MAX_ENGY } from './constants.js';

export class Player {
  /**
   * @param {1|2}   index   Player number.
   * @param {string} colour  CSS colour for UI elements (e.g. '#00cfff').
   */
  constructor(index, colour) {
    this.index  = index;
    this.name   = `Player ${index}`;
    this.colour = colour;

    this.modules   = [];
    this.energy    = ENGY_PER_TURN;
    this.maxEnergy = MAX_ENGY;
  }

  // ─── COMPUTED GETTERS ─────────────────────────────────────

  /** Returns the living Hub, or null. */
  get hub() {
    return this.modules.find(m => m.type === 'hub' && m.alive) || null;
  }

  /** All living modules. */
  living() {
    return this.modules.filter(m => m.alive);
  }

  /** Living missile launchers only. */
  missiles() {
    return this.modules.filter(m => m.type === 'missile' && m.alive);
  }

  // ─── MUTATION ─────────────────────────────────────────────

  /** @param {import('./Module.js').Module} module */
  addModule(module) {
    this.modules.push(module);
  }

  /** @param {import('./Module.js').Module} module */
  removeModule(module) {
    this.modules = this.modules.filter(m => m !== module);
  }

  /**
   * Add base replenishment plus any extractor bonus.
   * @param {number} [bonus=0]  Extra energy from extractors on resource pools.
   */
  replenishEnergy(bonus = 0) {
    this.energy = Math.min(this.maxEnergy, this.energy + ENGY_PER_TURN + bonus);
  }
}
