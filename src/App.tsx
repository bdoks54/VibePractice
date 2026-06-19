import React, { useState, useEffect, useRef } from 'react';
import './App.css';

// --- Type Definitions ---
interface Cell {
  r: number;
  c: number;
  isMine: boolean;
  isRevealed: boolean;
  isFlagged: boolean;
  neighborMines: number;
}

type GameState = 'idle' | 'playing' | 'won' | 'lost';
type DifficultyPreset = 'easy' | 'medium' | 'hard' | 'custom';
type ThemeType = 'modern-light' | 'modern-dark' | 'retro' | 'cyberpunk';

// --- Sound Effects Manager (Web Audio API Synthesizer) ---
class SoundSynth {
  private ctx: AudioContext | null = null;
  private enabled: boolean = true;

  constructor() {
    // Initialization is deferred to comply with browser audio policies
  }

  private initCtx() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  getEnabled() {
    return this.enabled;
  }

  playReveal() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      const ctx = this.ctx!;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(350, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(550, ctx.currentTime + 0.08);

      gain.gain.setValueAtTime(0.04, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.08);
    } catch (e) {
      console.warn('Audio play failed', e);
    }
  }

  playFlag() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      const ctx = this.ctx!;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(120, ctx.currentTime);
      osc.frequency.setValueAtTime(220, ctx.currentTime + 0.04);

      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.06);
    } catch (e) {
      console.warn('Audio play failed', e);
    }
  }

  playExplosion() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      const ctx = this.ctx!;
      const bufferSize = ctx.sampleRate * 0.7;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(350, ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(10, ctx.currentTime + 0.7);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      noise.start();
      noise.stop(ctx.currentTime + 0.7);
    } catch (e) {
      console.warn('Audio play failed', e);
    }
  }

  playWin() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      const ctx = this.ctx!;
      const now = ctx.currentTime;
      const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50];

      notes.forEach((freq, index) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + index * 0.08);

        gain.gain.setValueAtTime(0.04, now + index * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.08 + 0.15);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + index * 0.08);
        osc.stop(now + index * 0.08 + 0.15);
      });
    } catch (e) {
      console.warn('Audio play failed', e);
    }
  }
}

const synth = new SoundSynth();

// --- SVG Icons Components ---
const FlagIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" className="icon-svg" xmlns="http://www.w3.org/2000/svg">
    <path d="M4 21V4C4 4 7 2 11 4C15 6 20 4 20 4V15C20 15 15 17 11 15C7 13 4 15 4 15" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M4 4H11V15H4" fill="#ef4444" opacity="0.85"/>
  </svg>
);

const MineIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" className="icon-svg" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="12" r="7" fill="currentColor" />
    <path d="M12 2V5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
    <path d="M12 19V22" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
    <path d="M2 12H5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
    <path d="M19 12H22" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
    <path d="M4.93 4.93L7.05 7.05" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
    <path d="M16.95 16.95L19.07 19.07" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
    <path d="M19.07 4.93L16.95 7.05" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
    <path d="M7.05 16.95L4.93 19.07" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
    <circle cx="10" cy="10" r="1.5" fill="#fff" opacity="0.7" />
  </svg>
);

const TrophyIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ color: '#fbbf24', display: 'inline', verticalAlign: 'text-bottom' }}>
    <path d="M6 9H4.5C3.67 9 3 9.67 3 10.5V12C3 13.93 4.4 15.54 6.25 15.88" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M18 9H19.5C20.33 9 21 9.67 21 10.5V12C21 13.93 19.6 15.54 17.75 15.88" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M12 2C8.69 2 6 4.69 6 8V14C6 17.31 8.69 20 12 20C15.31 20 18 17.31 18 14V8C18 4.69 15.31 2 12 2Z" fill="#fbbf24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M12 20V22" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
    <path d="M8 22H16" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
  </svg>
);

const SoundOnIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M11 5L6 9H2V15H6L11 19V5Z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
    <path d="M15.54 8.46C16.4771 9.39762 17.0041 10.6692 17.0041 12C17.0041 13.3308 16.4771 14.6024 15.54 15.54" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
    <path d="M19.07 4.93C20.9447 6.80527 21.9984 9.3484 21.9984 12C21.9984 14.6516 20.9447 17.1947 19.07 19.07" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
  </svg>
);

const SoundOffIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M11 5L6 9H2V15H6L11 19V5Z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/>
    <path d="M23 9L17 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M17 9L23 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const HelpIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
    <path d="M9.09 9C9.3251 8.33167 9.78915 7.77111 10.4 7.41913C11.0108 7.06715 11.7253 6.94939 12.4187 7.08643C13.1122 7.22347 13.7373 7.60561 14.184 8.16616C14.6307 8.72671 14.867 9.42698 14.85 10.15C14.85 11.2 14.22 11.78 13.6 12.35C13.0416 12.8596 12.4632 13.35 12 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
    <line x1="12" y1="18" x2="12.01" y2="18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
  </svg>
);

export default function App() {
  // --- Difficulty Preset Configuration ---
  const PRESETS = {
    easy: { r: 9, c: 9, m: 10 },
    medium: { r: 16, c: 16, m: 40 },
    hard: { r: 16, c: 30, m: 99 },
  };

  // --- State Variables ---
  const [difficulty, setDifficulty] = useState<DifficultyPreset>('easy');
  const [rows, setRows] = useState(PRESETS.easy.r);
  const [cols, setCols] = useState(PRESETS.easy.c);
  const [mines, setMines] = useState(PRESETS.easy.m);

  // Custom configuration inputs
  const [customR, setCustomR] = useState(10);
  const [customC, setCustomC] = useState(10);
  const [customM, setCustomM] = useState(15);

  const [board, setBoard] = useState<Cell[][]>([]);
  const [gameState, setGameState] = useState<GameState>('idle');
  const [minesRemaining, setMinesRemaining] = useState(PRESETS.easy.m);
  const [timer, setTimer] = useState(0);
  const [isFirstClick, setIsFirstClick] = useState(true);
  const [smileyFace, setSmileyFace] = useState<'🙂' | '😮' | '😎' | '😵'>('🙂');
  const [detonatedMine, setDetonatedMine] = useState<{ r: number; c: number } | null>(null);

  // Theme & Sound settings
  const [theme, setTheme] = useState<ThemeType>('modern-dark');
  const [soundOn, setSoundOn] = useState(true);
  const [showHelp, setShowHelp] = useState(false);

  // Mobile convenience helpers
  const [mobileFlagMode, setMobileFlagMode] = useState(false);

  // Screen-size scaling factor for responsiveness
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);

  // Best times (leaderboard)
  const [bestTimes, setBestTimes] = useState<{ easy: number | null; medium: number | null; hard: number | null }>({
    easy: null,
    medium: null,
    hard: null,
  });

  // Refs for tracking timer and interactions
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const touchTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isLongPressRef = useRef(false);

  // --- Effects ---
  // Window resizing handler to make the grid automatically scale
  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Sync rows, cols, mines based on preset changes
  useEffect(() => {
    if (difficulty !== 'custom') {
      const preset = PRESETS[difficulty];
      setRows(preset.r);
      setCols(preset.c);
      setMines(preset.m);
    } else {
      setRows(customR);
      setCols(customC);
      setMines(customM);
    }
  }, [difficulty, customR, customC, customM]);

  // Load high scores and local preferences
  useEffect(() => {
    const storedEasy = localStorage.getItem('minesweeper_best_easy');
    const storedMedium = localStorage.getItem('minesweeper_best_medium');
    const storedHard = localStorage.getItem('minesweeper_best_hard');
    const storedTheme = localStorage.getItem('minesweeper_theme') as ThemeType;
    const storedSound = localStorage.getItem('minesweeper_sound');

    setBestTimes({
      easy: storedEasy ? parseInt(storedEasy, 10) : null,
      medium: storedMedium ? parseInt(storedMedium, 10) : null,
      hard: storedHard ? parseInt(storedHard, 10) : null,
    });

    if (storedTheme) setTheme(storedTheme);
    if (storedSound !== null) {
      const isSoundEnabled = storedSound === 'true';
      setSoundOn(isSoundEnabled);
      synth.setEnabled(isSoundEnabled);
    }
  }, []);

  // Core game setup effect triggered when rows/cols/mines change
  useEffect(() => {
    resetGame();
  }, [rows, cols, mines]);

  // Timer runner
  useEffect(() => {
    if (gameState === 'playing') {
      timerIntervalRef.current = setInterval(() => {
        setTimer((t) => {
          if (t >= 999) {
            clearInterval(timerIntervalRef.current!);
            return 999;
          }
          return t + 1;
        });
      }, 1000);
    } else {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    }

    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, [gameState]);

  // --- Sound toggle helper ---
  const toggleSound = () => {
    const newVal = !soundOn;
    setSoundOn(newVal);
    synth.setEnabled(newVal);
    localStorage.setItem('minesweeper_sound', newVal ? 'true' : 'false');
  };

  // --- Theme selector helper ---
  const handleThemeChange = (newTheme: ThemeType) => {
    setTheme(newTheme);
    localStorage.setItem('minesweeper_theme', newTheme);
  };

  // --- Minesweeper Core Logic ---

  // Initialize/Reset grid with blank cells
  const resetGame = () => {
    const newBoard: Cell[][] = [];
    for (let r = 0; r < rows; r++) {
      const rowArr: Cell[] = [];
      for (let c = 0; c < cols; c++) {
        rowArr.push({
          r,
          c,
          isMine: false,
          isRevealed: false,
          isFlagged: false,
          neighborMines: 0,
        });
      }
      newBoard.push(rowArr);
    }

    setBoard(newBoard);
    setGameState('idle');
    setMinesRemaining(mines);
    setTimer(0);
    setIsFirstClick(true);
    setSmileyFace('🙂');
    setDetonatedMine(null);
    setMobileFlagMode(false);
  };

  // Generate mines after the first click to guarantee safety
  const generateMines = (initialBoard: Cell[][], startR: number, startC: number) => {
    const availableCells: { r: number; c: number }[] = [];
    // Populate available cells, excluding the clicked cell and its direct neighbors to ensure a 0-neighbor opening
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const isNearStart = Math.abs(r - startR) <= 1 && Math.abs(c - startC) <= 1;
        if (!isNearStart) {
          availableCells.push({ r, c });
        }
      }
    }

    // In case board is too small to exclude all neighbors, fall back to just excluding start cell
    if (availableCells.length < mines) {
      availableCells.length = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (!(r === startR && c === startC)) {
            availableCells.push({ r, c });
          }
        }
      }
    }

    // Randomly place mines
    let placedMines = 0;
    const boardWithMines = initialBoard.map((row) => row.map((cell) => ({ ...cell })));

    while (placedMines < mines && availableCells.length > 0) {
      const randIndex = Math.floor(Math.random() * availableCells.length);
      const { r, c } = availableCells.splice(randIndex, 1)[0];
      boardWithMines[r][c].isMine = true;
      placedMines++;
    }

    // Calculate neighboring mine count for each cell
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (boardWithMines[r][c].isMine) continue;
        let count = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
              if (boardWithMines[nr][nc].isMine) count++;
            }
          }
        }
        boardWithMines[r][c].neighborMines = count;
      }
    }

    return boardWithMines;
  };

  // Check victory condition
  const checkWinCondition = (currentBoard: Cell[][]) => {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = currentBoard[r][c];
        if (!cell.isMine && !cell.isRevealed) {
          return false;
        }
      }
    }
    return true;
  };

  // Perform flood fill reveal (BFS)
  const revealCell = (boardState: Cell[][], startR: number, startC: number) => {
    const queue: { r: number; c: number }[] = [{ r: startR, c: startC }];
    boardState[startR][startC].isRevealed = true;

    while (queue.length > 0) {
      const { r, c } = queue.shift()!;
      const cell = boardState[r][c];

      if (cell.neighborMines === 0 && !cell.isMine) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
              const neighbor = boardState[nr][nc];
              if (!neighbor.isRevealed && !neighbor.isFlagged && !neighbor.isMine) {
                neighbor.isRevealed = true;
                queue.push({ r: nr, c: nc });
              }
            }
          }
        }
      }
    }
  };

  // Handles standard left click (or tap reveal)
  const handleCellClick = (r: number, c: number) => {
    if (gameState === 'lost' || gameState === 'won') return;

    let currentBoard = board.map((row) => row.map((cell) => ({ ...cell })));
    const clickedCell = currentBoard[r][c];

    // Ignore if flagged or already revealed
    if (clickedCell.isFlagged || clickedCell.isRevealed) return;

    // Guaranteed first-click safe logic
    let tempGameState = gameState;
    if (isFirstClick) {
      currentBoard = generateMines(currentBoard, r, c);
      setIsFirstClick(false);
      tempGameState = 'playing';
      setGameState('playing');
    }

    // Hit a mine
    if (currentBoard[r][c].isMine) {
      handleGameOver(currentBoard, r, c);
      return;
    }

    // Play reveal sound
    synth.playReveal();

    // Normal reveal
    revealCell(currentBoard, r, c);

    // Check for Win
    if (checkWinCondition(currentBoard)) {
      handleWin(currentBoard);
    } else {
      setBoard(currentBoard);
      if (isFirstClick) {
        setGameState('playing');
      }
    }
  };

  // Handle game win scenario
  const handleWin = (finalBoard: Cell[][]) => {
    setGameState('won');
    setSmileyFace('😎');
    synth.playWin();

    // Auto flag remaining unflagged mines
    const winBoard = finalBoard.map((row) =>
      row.map((cell) => {
        if (cell.isMine) {
          return { ...cell, isFlagged: true };
        }
        return cell;
      })
    );
    setBoard(winBoard);
    setMinesRemaining(0);

    // Leaderboard high score check (excluding custom difficulty)
    if (difficulty !== 'custom') {
      const currentBest = bestTimes[difficulty];
      if (currentBest === null || timer < currentBest) {
        localStorage.setItem(`minesweeper_best_${difficulty}`, timer.toString());
        setBestTimes((prev) => ({
          ...prev,
          [difficulty]: timer,
        }));
      }
    }
  };

  // Handle game over scenario
  const handleGameOver = (finalBoard: Cell[][], mineR: number, mineC: number) => {
    setGameState('lost');
    setSmileyFace('😵');
    setDetonatedMine({ r: mineR, c: mineC });
    synth.playExplosion();

    // Reveal entire board (highlight detonated mine, reveal hidden mines, show wrong flags)
    const gameOverBoard = finalBoard.map((row) =>
      row.map((cell) => {
        if (cell.isMine) {
          // Keep it flagged if flagged correctly, otherwise reveal
          if (!cell.isFlagged) {
            return { ...cell, isRevealed: true };
          }
        } else if (cell.isFlagged) {
          // Wrongly flagged cell
          return { ...cell, isRevealed: true, isWrongFlag: true } as any; // mark as wrong flag
        }
        return cell;
      })
    );

    setBoard(gameOverBoard);
  };

  // Handles cell flag toggle (right click / long press)
  const handleCellFlag = (r: number, c: number, e?: React.MouseEvent) => {
    if (e) e.preventDefault(); // Stop default browser context menu
    if (gameState === 'lost' || gameState === 'won' || board[r][c].isRevealed) return;

    synth.playFlag();
    const newBoard = board.map((row) => row.map((cell) => ({ ...cell })));
    const cell = newBoard[r][c];

    const isFlagging = !cell.isFlagged;
    cell.isFlagged = isFlagging;
    setBoard(newBoard);
    setMinesRemaining((prev) => prev + (isFlagging ? -1 : 1));
  };

  // Cell Interaction Router (Left Click vs Flag Mode)
  const handleCellPress = (r: number, c: number) => {
    if (mobileFlagMode) {
      handleCellFlag(r, c);
    } else {
      handleCellClick(r, c);
    }
  };

  // Double Click / Chording helper (automating neighborhood clear if matching flag count)
  const handleCellDoubleClick = (r: number, c: number) => {
    if (gameState !== 'playing' || !board[r][c].isRevealed) return;

    const cell = board[r][c];
    if (cell.neighborMines === 0) return;

    // Count flagged neighbors
    let flagCount = 0;
    const neighbors: { r: number; c: number }[] = [];

    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
          if (board[nr][nc].isFlagged) flagCount++;
          if (!board[nr][nc].isRevealed && !board[nr][nc].isFlagged) {
            neighbors.push({ r: nr, c: nc });
          }
        }
      }
    }

    // Chord if flagged neighbors match the cell's mine count hint
    if (flagCount === cell.neighborMines) {
      let currentBoard = board.map((row) => row.map((c) => ({ ...c })));
      let hitMine = false;
      let firstHitMineR = -1;
      let firstHitMineC = -1;

      for (const n of neighbors) {
        if (currentBoard[n.r][n.c].isMine) {
          hitMine = true;
          firstHitMineR = n.r;
          firstHitMineC = n.c;
          break;
        }
      }

      if (hitMine) {
        handleGameOver(currentBoard, firstHitMineR, firstHitMineC);
      } else {
        synth.playReveal();
        for (const n of neighbors) {
          revealCell(currentBoard, n.r, n.c);
        }
        if (checkWinCondition(currentBoard)) {
          handleWin(currentBoard);
        } else {
          setBoard(currentBoard);
        }
      }
    }
  };

  // Touch handlers for mobile (Supporting Long Press to Flag)
  const handleTouchStart = (r: number, c: number) => {
    if (gameState === 'lost' || gameState === 'won') return;
    isLongPressRef.current = false;
    touchTimerRef.current = setTimeout(() => {
      isLongPressRef.current = true;
      handleCellFlag(r, c);
    }, 550); // Flag trigger delay
  };

  const handleTouchEnd = (r: number, c: number, e: React.TouchEvent) => {
    if (touchTimerRef.current) {
      clearTimeout(touchTimerRef.current);
    }
    if (isLongPressRef.current) {
      e.preventDefault(); // Stop click emulation if flagged
    } else {
      // Direct action was a quick click, handled separately by click listener
    }
  };

  // --- Render Utilities ---

  // Format LCD integers to 3 digits (e.g., 005 or -02)
  const formatLCD = (num: number) => {
    const isNegative = num < 0;
    const absNum = Math.abs(num);
    const clamped = Math.min(absNum, 999);
    const padded = clamped.toString().padStart(3, '0');
    return isNegative ? `-${padded.slice(1)}` : padded;
  };

  // Calculate dynamic grid scaling to guarantee board fits on screen beautifully
  const getCellSize = () => {
    const horizontalMargin = 32; // card padding
    const maxAvailableWidth = windowWidth - horizontalMargin;
    const calculatedCellSize = Math.floor(maxAvailableWidth / cols);
    // Enforce size boundaries for usability
    return Math.max(16, Math.min(38, calculatedCellSize));
  };

  const cellSize = getCellSize();

  return (
    <div className={`minesweeper-app theme-${theme}`}>
      <header style={{ width: '100%', maxWidth: '600px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <h1 className="minesweeper-title">지뢰찾기</h1>
        <p className="minesweeper-subtitle">Modern & Beautiful Minesweeper Game</p>
      </header>

      {/* Settings Bar */}
      <div className="settings-bar">
        {/* Difficulty buttons */}
        <div className="settings-group">
          {(['easy', 'medium', 'hard', 'custom'] as DifficultyPreset[]).map((mode) => (
            <button
              key={mode}
              className={`difficulty-btn ${difficulty === mode ? 'active' : ''}`}
              onClick={() => setDifficulty(mode)}
            >
              {mode === 'easy' && '초급'}
              {mode === 'medium' && '중급'}
              {mode === 'hard' && '고급'}
              {mode === 'custom' && '커스텀'}
            </button>
          ))}
        </div>

        {/* Toolbar shortcuts */}
        <div className="settings-group">
          <button className="action-btn" onClick={toggleSound} title="사운드 설정">
            {soundOn ? <SoundOnIcon /> : <SoundOffIcon />}
          </button>
          <button className="action-btn" onClick={() => setShowHelp(true)} title="게임 방법">
            <HelpIcon />
          </button>
          <select
            className="theme-select"
            value={theme}
            onChange={(e) => handleThemeChange(e.target.value as ThemeType)}
          >
            <option value="modern-dark">Modern Dark</option>
            <option value="modern-light">Modern Light</option>
            <option value="retro">Retro Classic</option>
            <option value="cyberpunk">Cyberpunk Neon</option>
          </select>
        </div>
      </div>

      {/* Custom configuration form (shown when 'custom' is active) */}
      {difficulty === 'custom' && (
        <div className="custom-settings" style={{ marginBottom: '1rem', width: '100%', maxWidth: '600px' }}>
          <div className="custom-input-group">
            <label>세로 칸 (행)</label>
            <input
              type="number"
              min="5"
              max="40"
              value={customR}
              onChange={(e) => setCustomR(Math.max(5, Math.min(40, parseInt(e.target.value, 10) || 5)))}
            />
          </div>
          <div className="custom-input-group">
            <label>가로 칸 (열)</label>
            <input
              type="number"
              min="5"
              max="50"
              value={customC}
              onChange={(e) => setCustomC(Math.max(5, Math.min(50, parseInt(e.target.value, 10) || 5)))}
            />
          </div>
          <div className="custom-input-group">
            <label>지뢰 개수</label>
            <input
              type="number"
              min="1"
              max={Math.floor((customR * customC) * 0.8)}
              value={customM}
              onChange={(e) => {
                const maxAllowedMines = Math.floor((customR * customC) * 0.8);
                setCustomM(Math.max(1, Math.min(maxAllowedMines, parseInt(e.target.value, 10) || 1)));
              }}
            />
          </div>
          <button
            className="difficulty-btn active"
            onClick={resetGame}
            style={{ alignSelf: 'flex-end', marginTop: '0.5rem', height: 'fit-content' }}
          >
            적용 및 재시작
          </button>
        </div>
      )}

      {/* Main Game Interface Board Card */}
      <main className="minesweeper-card" style={{ width: '100%', maxWidth: `${Math.max(340, cols * cellSize + 48)}px` }}>
        
        {/* LCD Header Area */}
        <div className="game-header">
          {/* Remaining mines count display */}
          <div className="lcd-display" title="남은 지뢰 개수">
            {formatLCD(minesRemaining)}
          </div>

          {/* Smiley Reset button */}
          <button
            className="smiley-button"
            onClick={resetGame}
            onMouseDown={() => { if (gameState === 'playing') setSmileyFace('😮'); }}
            onMouseUp={() => { if (gameState === 'playing') setSmileyFace('🙂'); }}
            title="게임 재시작"
          >
            {smileyFace}
          </button>

          {/* Real-time Game Timer display */}
          <div className="lcd-display" title="진행 시간">
            {formatLCD(timer)}
          </div>
        </div>

        {/* Board container */}
        <div className="board-container">
          <div
            className="minefield-grid"
            style={{
              gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
              width: `${cols * cellSize}px`,
            }}
          >
            {board.map((row, rIndex) =>
              row.map((cell, cIndex) => {
                const isDetonated = detonatedMine && detonatedMine.r === rIndex && detonatedMine.c === cIndex;
                const cellClass = cell.isRevealed
                  ? cell.isMine
                    ? isDetonated
                      ? 'revealed cell-mine-detonated'
                      : 'revealed cell-mine'
                    : (cell as any).isWrongFlag
                      ? 'revealed cell-wrong-flag'
                      : 'revealed'
                  : 'unrevealed';

                return (
                  <button
                    key={`${rIndex}-${cIndex}`}
                    className={`minefield-cell ${cellClass}`}
                    style={{
                      width: `${cellSize}px`,
                      height: `${cellSize}px`,
                      fontSize: `${cellSize * 0.5}px`,
                    }}
                    onClick={() => handleCellPress(rIndex, cIndex)}
                    onContextMenu={(e) => handleCellFlag(rIndex, cIndex, e)}
                    onDoubleClick={() => handleCellDoubleClick(rIndex, cIndex)}
                    onTouchStart={() => handleTouchStart(rIndex, cIndex)}
                    onTouchEnd={(e) => handleTouchEnd(rIndex, cIndex, e)}
                  >
                    {/* Render Flag inside cell */}
                    {!cell.isRevealed && cell.isFlagged && <FlagIcon />}

                    {/* Render Mines inside cell (revealed at game over) */}
                    {cell.isRevealed && cell.isMine && <MineIcon />}

                    {/* Render Wrong Flag marker */}
                    {cell.isRevealed && (cell as any).isWrongFlag && (
                      <div style={{ position: 'relative', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyItems: 'center' }}>
                        <FlagIcon />
                        <span style={{ position: 'absolute', fontSize: `${cellSize * 0.75}px`, color: '#ef4444', fontWeight: 900, top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }}>✕</span>
                      </div>
                    )}

                    {/* Render Neighbor mines numbers */}
                    {cell.isRevealed && !cell.isMine && !(cell as any).isWrongFlag && cell.neighborMines > 0 && (
                      <span className={`num-${cell.neighborMines}`}>{cell.neighborMines}</span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Dynamic Game Overlay messages */}
        {gameState === 'won' && (
          <div className="game-status-text status-won">
            🎉 축하합니다! 모든 안전한 칸을 찾았습니다!
          </div>
        )}
        {gameState === 'lost' && (
          <div className="game-status-text status-lost">
            💥 지뢰가 폭발했습니다! 다시 시도해 보세요.
          </div>
        )}

        {/* Mobile Flag Mode Convenience Toggle (visible only on narrow viewports for usability) */}
        {windowWidth < 768 && (
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: '0.25rem' }}>
            <button
              className={`difficulty-btn ${mobileFlagMode ? 'active' : ''}`}
              onClick={() => setMobileFlagMode(!mobileFlagMode)}
              style={{ width: '100%', padding: '0.6rem', display: 'flex', justifyContent: 'center', gap: '0.5rem' }}
            >
              <span style={{ display: 'flex', alignItems: 'center', width: '1.25rem', height: '1.25rem' }}><FlagIcon /></span>
              {mobileFlagMode ? '현재: 깃발 꽂기 모드' : '현재: 일반 열기 모드'}
            </button>
          </div>
        )}

        {/* Micro instructions prompt */}
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <span className="instructions">
            {windowWidth >= 768
              ? '💡 마우스 좌클릭: 열기 | 우클릭: 깃발 토글 | 더블 클릭: 주변 자동 열기(Chord)'
              : '💡 터치: 열기 | 길게 누르기(0.5초): 깃발 토글 | 하단 모드 버튼 활용 가능'}
          </span>
        </div>
      </main>

      {/* Scoreboard Leaderboard view */}
      <footer style={{ marginTop: '2rem', width: '100%', maxWidth: '600px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
        <div className="scoreboard-section">
          <div className="scoreboard-title">
            <TrophyIcon /> 최고 기록 (난이도별 최단 시간)
          </div>
          <div className="scores-grid">
            <div className="score-card">
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>초급 (Easy)</div>
              <div className="score-val">{bestTimes.easy !== null ? `${bestTimes.easy}초` : '--'}</div>
            </div>
            <div className="score-card">
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>중급 (Medium)</div>
              <div className="score-val">{bestTimes.medium !== null ? `${bestTimes.medium}초` : '--'}</div>
            </div>
            <div className="score-card">
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>고급 (Hard)</div>
              <div className="score-val">{bestTimes.hard !== null ? `${bestTimes.hard}초` : '--'}</div>
            </div>
          </div>
        </div>
      </footer>

      {/* Game Rules / Help Modal Overlay */}
      {showHelp && (
        <div className="help-modal-overlay" onClick={() => setShowHelp(false)}>
          <div className="help-modal" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 0.5rem 0', color: 'var(--text-primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
              🎮 지뢰찾기 조작 및 규칙 가이드
            </h3>
            
            <div style={{ fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', color: 'var(--text-primary)', lineHeight: '1.5', textAlign: 'left' }}>
              <div>
                <strong>1. 게임의 목표</strong><br />
                지뢰가 들어있는 칸을 피해서, 지뢰가 없는 모든 안전한 칸을 열면 승리합니다!
              </div>
              
              <div>
                <strong>2. 마우스 조작법 (PC)</strong>
                <ul>
                  <li><strong>좌클릭:</strong> 타일 열기</li>
                  <li><strong>우클릭:</strong> 지뢰가 의심되는 곳에 깃발 꽂기</li>
                  <li><strong>더블 클릭 / 휠 클릭:</strong> 숫자가 열린 칸 주변에 깃발 개수가 일치할 때, 주변의 나머지 안전한 칸들을 한 번에 자동으로 엽니다 (Chord).</li>
                </ul>
              </div>

              <div>
                <strong>3. 모바일 터치 조작법 (모바일)</strong>
                <ul>
                  <li><strong>가볍게 터치:</strong> 타일 열기</li>
                  <li><strong>길게 누르기 (0.55초):</strong> 깃발 꽂기/해제</li>
                  <li>하단에 있는 <strong>'열기/깃발 모드 버튼'</strong>을 활용하면 가볍게 터치하는 것만으로도 모드를 전환해 쉽게 플레이할 수 있습니다.</li>
                </ul>
              </div>

              <div>
                <strong>4. 특장점</strong>
                <ul>
                  <li><strong>첫 클릭 100% 안전 보장:</strong> 처음으로 클릭하는 위치는 절대로 지뢰가 아니며, 주변에 충분한 빈칸이 나오도록 보장합니다.</li>
                  <li><strong>풍성한 사운드 피드백:</strong> 지뢰 개봉, 깃발 설치, 게임 승리 및 패배 시 사운드 효과가 재생됩니다 (우상단에서 On/Off 가능).</li>
                  <li><strong>다양한 테마:</strong> Retro, Cyberpunk, Modern 등 취향에 따라 테마를 변경할 수 있습니다.</li>
                </ul>
              </div>
            </div>

            <button className="modal-close-btn" onClick={() => setShowHelp(false)}>
              닫기
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
