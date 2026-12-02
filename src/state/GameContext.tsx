/**
 * Holds the current run for the whole app. Every change goes through `act`,
 * which runs a pure engine function, shows a friendly toast if the move is
 * not allowed, and saves progress to SQLite.
 */
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { GameError, newRun, RunState } from '../engine/game';
import * as DB from '../db/db';

export type Screen = 'home' | 'game' | 'stats' | 'help';

interface Ctx {
  run: RunState | null;
  screen: Screen;
  hasSave: boolean;
  ready: boolean;
  toast: string | null;
  setScreen: (s: Screen) => void;
  clearToast: () => void;
  notify: (msg: string) => void;
  startNewRun: (demo?: boolean) => Promise<void>;
  continueRun: () => void;
  act: (fn: (s: RunState) => RunState) => boolean;
}

const GameCtx = createContext<Ctx | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [run, setRun] = useState<RunState | null>(null);
  const [screen, setScreen] = useState<Screen>('home');
  const [ready, setReady] = useState(false);
  const [hasSave, setHasSave] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const runId = useRef<number | null>(null);
  const runRef = useRef<RunState | null>(null);
  runRef.current = run;

  const notify = useCallback((msg: string) => setToast(msg), []);

  useEffect(() => {
    DB.loadSave()
      .then((save) => {
        if (save) {
          runId.current = save.runId;
          setRun(save.state);
          setHasSave(true);
        }
      })
      .catch(() => setToast("Couldn't load your saved game, but you can start a new run."))
      .finally(() => setReady(true));
  }, []);

  const persist = useCallback(async (prev: RunState, next: RunState) => {
    const id = runId.current;
    if (id == null) return;
    try {
      const weekEnded = prev.phase === 'sim' && (next.phase === 'result' || next.phase === 'gameover');
      if (weekEnded && next.lastResult) await DB.recordWeek(id, next.lastResult, next.peak);
      if (next.phase === 'gameover') {
        await DB.clearSave();
        setHasSave(false);
      } else {
        await DB.saveRun(id, next);
        setHasSave(true);
      }
    } catch {
      setToast("Heads up: couldn't save progress to this phone.");
    }
  }, []);

  const act = useCallback(
    (fn: (s: RunState) => RunState) => {
      const prev = runRef.current;
      if (!prev) return false;
      try {
        const next = fn(prev);
        runRef.current = next;
        setRun(next);
        persist(prev, next);
        return true;
      } catch (e) {
        if (e instanceof GameError) setToast(e.message);
        else {
          console.error(e);
          setToast('Oops, something went wrong. Try that again.');
        }
        return false;
      }
    },
    [persist],
  );

  const startNewRun = useCallback(async (demo = false) => {
    const seed = Math.floor(Math.random() * 2 ** 31);
    const fresh = newRun(seed, demo);
    try {
      runId.current = await DB.createRun(seed);
      await DB.saveRun(runId.current, fresh);
      setHasSave(true);
    } catch {
      runId.current = null;
      setToast("Saving isn't available, but you can still play.");
    }
    setRun(fresh);
    setScreen('game');
  }, []);

  const continueRun = useCallback(() => {
    if (run) setScreen('game');
  }, [run]);

  return (
    <GameCtx.Provider
      value={{ run, screen, hasSave, ready, toast, setScreen, clearToast: () => setToast(null), notify, startNewRun, continueRun, act }}
    >
      {children}
    </GameCtx.Provider>
  );
}

export function useGame() {
  const ctx = useContext(GameCtx);
  if (!ctx) throw new Error('useGame must be used inside GameProvider');
  return ctx;
}

/** For screens that only render during a run. */
export function useRun(): RunState {
  const { run } = useGame();
  if (!run) throw new Error('No active run');
  return run;
}
