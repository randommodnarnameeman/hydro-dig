import { GameUI } from './ui.js';
import { HydroDigGame } from './engine.js';

const canvas = document.getElementById('game-canvas');
const ui = new GameUI();
const game = new HydroDigGame(canvas, ui);
ui.bind(game);

// Expose for debugging/inspection if needed
window.__hydroDig = game;
