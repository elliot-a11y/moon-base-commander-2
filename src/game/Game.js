console.log('[Game] loaded');

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  start() {
    console.log('[Game] started');
  }
}
