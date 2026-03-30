import type { FormEvent } from "react";
import { CATEGORIES, type Answers, type Room } from "@/lib/npat";

type RoomLayoutProps = {
  room: Room;
  currentPlayerId: string;
  currentPlayerName: string;
  isHost: boolean;
  loading: boolean;
  hasSubmitted: boolean;
  hasScored: boolean;
  draftAnswers: Answers;
  leaderboard: Room["players"];
  submittedCount: number;
  scoreSubmittedCount: number;
  stoppedByName: string;
  onDraftChange: (category: keyof Answers, value: string) => void;
  onSubmitAnswers: (event: FormEvent<HTMLFormElement>) => void;
  onSubmitPeerScores: (event: FormEvent<HTMLFormElement>) => void;
  onStartGame: () => void;
  onNextRound: () => void;
  onCopyRoomCode: () => void;
  onLeaveRoom: () => void;
};

export function RoomLayout({
  room,
  currentPlayerId,
  currentPlayerName,
  isHost,
  loading,
  hasSubmitted,
  hasScored,
  draftAnswers,
  leaderboard,
  submittedCount,
  scoreSubmittedCount,
  stoppedByName,
  onDraftChange,
  onSubmitAnswers,
  onSubmitPeerScores,
  onStartGame,
  onNextRound,
  onCopyRoomCode,
  onLeaveRoom,
}: RoomLayoutProps) {
  return (
    <section className="room-grid">
      <article className="panel room-main">
        <header className="room-header">
          <div>
            <p className="room-meta">Room {room.code}</p>
            <h2 className="room-title">{room.game.phase.toUpperCase()}</h2>
          </div>
          <div className="header-actions">
            <button type="button" className="ghost-button" onClick={onCopyRoomCode}>
              Copy Code
            </button>
            <button type="button" className="ghost-button" onClick={onLeaveRoom}>
              Exit
            </button>
          </div>
        </header>

        {room.game.phase === "lobby" ? (
          <div className="content-block">
            <p className="lobby-copy">
              Welcome {currentPlayerName || "Player"}. Ask friends to join this room code.
            </p>
            <ul className="player-list">
              {room.players.map((player) => (
                <li key={player.id} className="player-pill">
                  {player.name}
                </li>
              ))}
            </ul>
            {isHost ? (
              <button
                type="button"
                className="menu-button small"
                onClick={onStartGame}
                disabled={loading}
              >
                {loading ? "Starting..." : "Start Game"}
              </button>
            ) : (
              <p className="lobby-copy">Waiting for host to start.</p>
            )}
          </div>
        ) : null}

        {room.game.phase === "round" ? (
          <div className="content-block">
            <div className="round-chip-row">
              <span className="round-chip">
                Round {room.game.roundNumber}/{room.game.totalRounds}
              </span>
              <span className="round-chip letter">Letter {room.game.currentLetter}</span>
              <span className="round-chip">Submitted {submittedCount}/{room.players.length}</span>
            </div>

            <form onSubmit={onSubmitAnswers} className="answer-grid">
              {CATEGORIES.map((category) => (
                <label key={category} className="field-label stacked">
                  {category.charAt(0).toUpperCase() + category.slice(1)}
                  <input
                    className="field"
                    value={draftAnswers[category]}
                    onChange={(event) => onDraftChange(category, event.target.value)}
                    placeholder={`${room.game.currentLetter}...`}
                    disabled={hasSubmitted}
                  />
                </label>
              ))}

              <div className="action-row">
                <button
                  type="submit"
                  className="menu-button small"
                  disabled={loading || hasSubmitted}
                >
                  {hasSubmitted ? "Submitted" : loading ? "Saving..." : "Submit"}
                </button>
              </div>
            </form>
            <p className="lobby-copy">
              Round ends immediately when the first player submits all four answers.
            </p>
          </div>
        ) : null}

        {room.game.phase === "scoring" ? (
          <div className="content-block">
            <h3 className="sub-title">Peer Scoring</h3>
            <p className="lobby-copy">
              {stoppedByName || "A player"} completed first. Score other players now.
            </p>
            <p className="lobby-copy">
              Submitted scorecards: {scoreSubmittedCount}/{room.players.length}
            </p>

            {hasScored ? (
              <p className="notice-text">You already submitted your scorecard.</p>
            ) : (
              <form onSubmit={onSubmitPeerScores} className="content-block">
                {room.players
                  .filter((player) => player.id !== currentPlayerId)
                  .map((target) => (
                    <div key={target.id} className="score-card">
                      <p className="field-label">Score {target.name}</p>
                      <div className="answer-grid">
                        {CATEGORIES.map((category) => {
                          const answer = room.game.submissions[target.id]?.[category] ?? "";

                          return (
                            <label key={`${target.id}-${category}`} className="field-label stacked">
                              {category.charAt(0).toUpperCase() + category.slice(1)}
                              <p className="score-answer">Answer: {answer || "(blank)"}</p>
                              <select
                                name={`${target.id}:${category}`}
                                className="field"
                                defaultValue="0"
                              >
                                <option value="10">10 - Best / unique</option>
                                <option value="5">5 - Duplicate / partial</option>
                                <option value="0">0 - Invalid / blank</option>
                              </select>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                <button type="submit" className="menu-button small" disabled={loading}>
                  {loading ? "Submitting..." : "Submit Scores"}
                </button>
              </form>
            )}
          </div>
        ) : null}

        {room.game.phase === "review" ? (
          <div className="content-block">
            <h3 className="sub-title">Round {room.game.roundNumber} Results</h3>
            <p className="lobby-copy">Round ended by: {stoppedByName || "Unknown"}</p>
            <ul className="result-list">
              {room.game.results.map((entry) => (
                <li key={entry.playerId} className="result-item">
                  <div>
                    <strong>{entry.playerName}</strong>
                    <p className="detail-line">
                      N {entry.details.name} | P {entry.details.place} | A {entry.details.animal} | T {entry.details.thing}
                    </p>
                  </div>
                  <span className="score-badge">+{entry.total}</span>
                </li>
              ))}
            </ul>
            {isHost ? (
              <button
                type="button"
                className="menu-button small"
                onClick={onNextRound}
                disabled={loading}
              >
                {loading ? "Starting..." : "Next Round"}
              </button>
            ) : (
              <p className="lobby-copy">Waiting for host to start next round.</p>
            )}
          </div>
        ) : null}

        {room.game.phase === "finished" ? (
          <div className="content-block">
            <h3 className="sub-title">Game Finished</h3>
            <p className="lobby-copy">Winner: {leaderboard[0]?.name ?? "-"}</p>
            <button type="button" className="ghost-button" onClick={onLeaveRoom}>
              Back to Menu
            </button>
          </div>
        ) : null}
      </article>

      <aside className="panel room-side">
        <h3 className="sub-title">Leaderboard</h3>
        <ol className="leader-list">
          {leaderboard.map((player) => (
            <li key={player.id} className="leader-item">
              <span>{player.name}</span>
              <strong>{room.game.scores[player.id] ?? 0}</strong>
            </li>
          ))}
        </ol>
      </aside>
    </section>
  );
}
