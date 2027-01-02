import { Logo } from './icons.tsx';
import { useUi } from './store.ts';
import { DataPanel } from './Data.tsx';
import { ControlPanel, Lobby, Online } from './Online.tsx';
import { Stands } from './Stands.tsx';
import { Story } from './Story.tsx';
import { BackupPanel } from './Backup.tsx';
import { Locker } from './Locker.tsx';
import { Btn, type P, Panel } from './parts.tsx';
import { Rules } from './Rules.tsx';
import { SpeedTest } from './SpeedTest.tsx';
import { FriendList, Invitation, Scores } from './Friends.tsx';
import { AgePage, TooYoung } from './Age.tsx';
import { Title, Tour, Versus } from './Title.tsx';
import { Grip, Hud } from './Play.tsx';
import { ResultCard } from './Result.tsx';
import { LearnPanel, LogPanel, PausePanel, PretendAd, SensorPanel } from './Panels.tsx';
import { GuidePanel, SettingsPanel } from './Settings.tsx';

export function App({ game }: P) {
  const screen = useUi(game.ui, u => u.screen),
    panel = useUi(game.ui, u => u.panel),
    unkept = useUi(game.ui, u => u.unkept),
    dark = useUi(game.ui, u => u.screen === 'grip' && u.mode === 'friend');
  return (
    <>
      {dark && <div className="vignette" />}
      {screen === 'boot' && (
        <div className="boot">
          <Logo />
        </div>
      )}
      {screen === 'age' && <AgePage game={game} />}
      {screen === 'title' && <Title game={game} />}
      {screen === 'locker' && <Locker game={game} />}
      {screen === 'tour' && <Tour game={game} />}
      {screen === 'story' && <Story game={game} />}
      {screen === 'online' && <Online game={game} />}
      {screen === 'lobby' && <Lobby game={game} />}
      {screen === 'watch' && <Stands game={game} />}
      {screen === 'speed' && <SpeedTest game={game} />}
      {screen === 'versus' && <Versus game={game} />}
      {(screen === 'play' || screen === 'grip') && <Hud game={game} />}
      {screen === 'grip' && !panel && <Grip game={game} />}
      {screen === 'result' && <ResultCard game={game} />}
      {unkept && !panel && (screen === 'title' || screen === 'result' || screen === 'tour') && (
        <Panel title="Nothing gets saved">
          <p>
            This browser won't let the game save. Your phone may be full, or this is a private window. If you close the game now, you'll
            lose what you win from here on.
          </p>
          <Btn kind="main" onClick={() => game.ui.set({ unkept: false })}>
            <b>OK</b>
          </Btn>
        </Panel>
      )}
      {panel === 'pause' && <PausePanel game={game} />}
      {panel === 'settings' && <SettingsPanel game={game} />}
      {panel === 'guide' && <GuidePanel game={game} />}
      {panel === 'backup' && (
        <Panel title="Backup" onClose={() => game.closePanel()}>
          <div className="stack backup">
            <BackupPanel game={game} />
          </div>
        </Panel>
      )}
      {panel === 'data' && <DataPanel game={game} />}
      {panel === 'learn' && <LearnPanel game={game} />}
      {panel === 'rules' && (
        <Panel title="How it works" wide onClose={() => game.closePanel()}>
          <Rules game={game} />
        </Panel>
      )}
      {panel === 'scores' && (
        <Panel title="High scores" onClose={() => game.closePanel()}>
          <Scores game={game} />
        </Panel>
      )}
      {panel === 'friends' && (
        <Panel title="Invite" onClose={() => game.closePanel()}>
          <FriendList game={game} />
          <Btn onClick={() => void game.company.inviteAll()}>
            <b>Send a link</b>
            <small>To anybody else</small>
          </Btn>
        </Panel>
      )}
      {panel === 'control' && <ControlPanel game={game} />}
      {panel === 'young' && <TooYoung game={game} />}
      {game.online && <Invitation game={game} />}
      {panel === 'sensor' && <SensorPanel game={game} />}
      {panel === 'log' && <LogPanel game={game} />}
      {panel === 'second' && (
        <Panel title="One more ball?">
          <p>
            Watch an advert and carry on from here. You keep your score, your multiplier and your opponent. You can do this once in a run.
          </p>
          <div className="stack">
            <Btn kind="main" onClick={() => void game.results.second(true)}>
              <b>Watch and carry on</b>
            </Btn>
            <Btn onClick={() => void game.results.second(false)}>
              <b>{screen !== 'title' ? 'No, show my result' : 'No, thanks'}</b>
            </Btn>
          </div>
        </Panel>
      )}
      {panel === 'advert' && <PretendAd game={game} />}
    </>
  );
}
