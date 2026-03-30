import type { FormEvent } from "react";

type MenuView = "menu" | "howto" | "create" | "join";

type MenuCardProps = {
  view: MenuView;
  loading: boolean;
  playerName: string;
  roomCodeInput: string;
  roundCount: string;
  error: string;
  notice: string;
  onChangeView: (view: MenuView) => void;
  onPlayerNameChange: (value: string) => void;
  onRoomCodeInputChange: (value: string) => void;
  onRoundCountChange: (value: string) => void;
  onCreateRoom: (event: FormEvent<HTMLFormElement>) => void;
  onJoinRoom: (event: FormEvent<HTMLFormElement>) => void;
};

export function MenuCard({
  view,
  loading,
  playerName,
  roomCodeInput,
  roundCount,
  error,
  notice,
  onChangeView,
  onPlayerNameChange,
  onRoomCodeInputChange,
  onRoundCountChange,
  onCreateRoom,
  onJoinRoom,
}: MenuCardProps) {
  return (
    <article className="panel">
      <h1 className="menu-title">Name, Place, Animal, Thing</h1>

      {view === "menu" ? (
        <nav className="menu-actions" aria-label="Primary actions">
          <button
            type="button"
            className="menu-button"
            onClick={() => onChangeView("howto")}
          >
            How To Play
          </button>
          <button
            type="button"
            className="menu-button"
            onClick={() => onChangeView("join")}
          >
            Join Existing Game
          </button>
          <button
            type="button"
            className="menu-button"
            onClick={() => onChangeView("create")}
          >
            Create New Game
          </button>
        </nav>
      ) : null}

      {view === "howto" ? (
        <div className="content-block">
          <p>1. Create or join a room with a 5 character code.</p>
          <p>2. Host starts the game when everyone has joined.</p>
          <p>3. Fill Name, Place, Animal, Thing for the current letter.</p>
          <p>4. First full submission ends the round automatically.</p>
          <p>5. Players score others only: 10, 5, or 0 per category.</p>
          <button type="button" className="ghost-button" onClick={() => onChangeView("menu")}>
            Back
          </button>
        </div>
      ) : null}

      {view === "create" ? (
        <form className="content-block" onSubmit={onCreateRoom}>
          <label className="field-label" htmlFor="host-name">
            Your Name
          </label>
          <input
            id="host-name"
            value={playerName}
            onChange={(event) => onPlayerNameChange(event.target.value)}
            className="field"
            placeholder="Aarav"
          />

          <label className="field-label" htmlFor="round-count">
            Rounds (1 to 12)
          </label>
          <input
            id="round-count"
            type="number"
            min={1}
            max={12}
            value={roundCount}
            onChange={(event) => onRoundCountChange(event.target.value)}
            className="field"
          />

          <div className="action-row">
            <button type="submit" className="menu-button small" disabled={loading}>
              {loading ? "Creating..." : "Create Room"}
            </button>
            <button type="button" className="ghost-button" onClick={() => onChangeView("menu")}>
              Back
            </button>
          </div>
        </form>
      ) : null}

      {view === "join" ? (
        <form className="content-block" onSubmit={onJoinRoom}>
          <label className="field-label" htmlFor="join-name">
            Your Name
          </label>
          <input
            id="join-name"
            value={playerName}
            onChange={(event) => onPlayerNameChange(event.target.value)}
            className="field"
            placeholder="Mira"
          />

          <label className="field-label" htmlFor="join-room-code">
            Room Code
          </label>
          <input
            id="join-room-code"
            value={roomCodeInput}
            onChange={(event) => onRoomCodeInputChange(event.target.value)}
            maxLength={5}
            className="field"
            placeholder="A1B2C"
          />

          <div className="action-row">
            <button type="submit" className="menu-button small" disabled={loading}>
              {loading ? "Joining..." : "Join Room"}
            </button>
            <button type="button" className="ghost-button" onClick={() => onChangeView("menu")}>
              Back
            </button>
          </div>
        </form>
      ) : null}

      {error ? <p className="error-text">{error}</p> : null}
      {notice ? <p className="notice-text">{notice}</p> : null}
    </article>
  );
}
