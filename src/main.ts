import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, setGameDimensions } from './constants';
import BootScene from './scenes/BootScene';
import MenuScene from './scenes/MenuScene';
import GameScene from './scenes/GameScene';
import UIScene from './scenes/UIScene';
import GameOverScene from './scenes/GameOverScene';
import { initMobileControls } from './mobile-controls';

// Always use landscape dimensions so the game loads correctly regardless of orientation
setGameDimensions(
  Math.max(window.innerWidth, window.innerHeight),
  Math.min(window.innerWidth, window.innerHeight),
);

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#111111',
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  scene: [BootScene, MenuScene, GameScene, UIScene, GameOverScene],
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    parent: document.body,
  },
};

const game = new Phaser.Game(config);
game.events.once('ready', () => initMobileControls(game.canvas));
