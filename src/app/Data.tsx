// What is saved about the player, where, and how to get rid of it. Every sentence here has to be true: see docs/ONLINE.md for what the meeting place keeps.
import { useState } from 'react';
import { MONTHS, ONLINE_FROM } from './age.ts';
import { useUi } from './store.ts';
import { Btn, type P, Panel } from './parts.tsx';

type Step = 'read' | 'online' | 'all' | 'busy' | 'gone' | 'failed';

export function DataPanel({ game }: P) {
  const [step, go] = useState<Step>('read'),
    up = useUi(game.ui, u => u.pals.up),
    { pals, born } = game.saved,
    stop = () => {
      game.sound.click('no');
      go('read');
    };
  const forget = async () => {
      go('busy');
      go((await game.company.forget()) ? 'gone' : 'failed');
    },
    all = async () => {
      go('busy');
      if (!(await game.company.startOver())) go('failed');
    };
  if (step === 'online')
    return (
      <Panel title="Delete it all?">
        <p>
          Your name, outfit and high scores are deleted online, and so is your friends list. You also disappear from your friends' lists.
          Your progress on this phone stays.
        </p>
        <div className="stack">
          <Btn kind="main" onClick={stop}>
            <b>Keep it</b>
          </Btn>
          <Btn onClick={() => void forget()}>
            <b>Delete my online data</b>
          </Btn>
        </div>
      </Panel>
    );
  if (step === 'all')
    return (
      <Panel title="Start over?">
        <p>
          You lose your level, coins, outfits, pets, stars, high scores and settings{pals ? ', and your friends too' : ''}. Nobody can bring
          them back. If you're not sure, save a backup code first.
        </p>
        <div className="stack">
          <Btn kind="main" onClick={stop}>
            <b>Keep everything</b>
          </Btn>
          <Btn onClick={() => void all()}>
            <b>Delete everything</b>
          </Btn>
        </div>
      </Panel>
    );
  return (
    <Panel title="Your data" onClose={() => game.closePanel()}>
      <div className="sets data" data-scroll>
        <p>Your progress is saved on this phone. Nobody tracks what you do here.</p>
        {born && (
          <p>
            You said you were born in {MONTHS[born.m - 1]} {born.y}. That's only saved on this phone. Online play is for players aged{' '}
            {ONLINE_FROM} and over.
          </p>
        )}
        {game.online && (
          <>
            <p>
              In a lobby the others see your name, outfit, level and what you've called your pet. While you play a friend, your phones
              connect directly if they can, so your friend's phone can see your internet address. The lobby is deleted an hour after
              everybody has left.
            </p>
            <p>
              Once you add a friend, your name, outfit, high scores and friends list are saved online, so that your friends can see how
              you're doing. If you don't come back for half a year, they're deleted.
            </p>
          </>
        )}
        {step === 'busy' ? (
          <p role="status">One moment…</p>
        ) : step === 'failed' ? (
          <p role="alert">That didn't work, so nothing was deleted here. Check your internet and try again.</p>
        ) : (
          step === 'gone' && <p role="status">Done. Nothing about you is saved online any more.</p>
        )}
        {pals && (
          <Btn
            kind="wide"
            disabled={!up || step === 'busy'}
            onClick={() => {
              game.sound.click('soft');
              go('online');
            }}
          >
            <b>Delete my online data</b>
            <small>{up ? 'Your friends list goes too' : 'You need internet for this'}</small>
          </Btn>
        )}
        <Btn
          kind="wide"
          disabled={(pals && !up) || step === 'busy'}
          onClick={() => {
            game.sound.click('soft');
            go('all');
          }}
        >
          <b>Start over</b>
          <small>{pals && !up ? 'You need internet for this' : 'Deletes your progress on this phone'}</small>
        </Btn>
      </div>
    </Panel>
  );
}
