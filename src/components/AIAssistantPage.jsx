import { useEffect, useRef } from "react";
import {
  Bookmark,
  BookmarkCheck,
  Bot,
  MessageSquarePlus,
  Play,
  Send,
  Sparkles,
  User,
} from "lucide-react";
import SongCard from "./SongCard";

function AIAssistantPage({
  messages,
  prompt,
  onPromptChange,
  onSendPrompt,
  onClearChat,
  loading,
  error,
  selectedMood,
  currentSongId,
  savedPlaylistKeys,
  onSavePlaylist,
  isFavorite,
  getArtistName,
  getMoodName,
  onPlaySong,
  onToggleFavorite,
  onOpenExternal,
  onInspectSong,
  onAddToPlaylist,
  compact = false,
  onOpenFullAssistant,
}) {
  const threadEndRef = useRef(null);

  const suggestedPrompts = [
    "Suggest Telugu romantic songs for a rainy evening",
    "Give me energetic Hindi songs for gym workouts",
    "Recommend peaceful English songs for studying",
    "Suggest emotional songs for a breakup",
    "Create a playlist for a long road trip",
    `Recommend ${selectedMood.toLowerCase()} songs based on my current mood`,
  ];

  const followUpPrompts = [
    "Suggest different songs",
    "Make it more energetic",
    "Switch to Telugu",
    "Switch to Hindi",
    "Switch to English",
  ];

  useEffect(() => {
    if (!compact && messages.length > 0) {
      threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [compact, loading, messages.length]);

  const handleSubmit = (event) => {
    event.preventDefault();
    onSendPrompt(prompt);
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (!loading && prompt.trim().length >= 2) {
        onSendPrompt(prompt);
      }
    }
  };

  const visibleMessages = compact ? messages.slice(-2) : messages;

  return (
    <section
      className={`ai-chat-shell ${compact ? "ai-chat-compact" : ""}`}
      aria-label="Moodify AI Music Assistant"
    >
      {/* Header */}
      <div className="ai-chat-header">
        <div className="ai-profile">
          <div className="ai-avatar-badge" aria-hidden="true">
            <Bot size={22} />
          </div>
          <div>
            <div className="ai-title-row">
              <h2>Moodify AI</h2>
              <span className="moodify-badge">
                <Sparkles size={11} />
                Gemini Curator
              </span>
            </div>
            <p>
              Natural-language music discovery grounded in your Supabase
              catalogue.
            </p>
          </div>
        </div>

        <div className="ai-header-actions">
          {compact && onOpenFullAssistant && (
            <button
              type="button"
              className="moodify-btn moodify-btn-secondary"
              onClick={onOpenFullAssistant}
            >
              Open Full Chat
            </button>
          )}
          {messages.length > 0 && (
            <button
              type="button"
              className="moodify-btn moodify-btn-ghost"
              onClick={onClearChat}
              disabled={loading}
            >
              <MessageSquarePlus size={16} />
              <span>New Chat</span>
            </button>
          )}
        </div>
      </div>

      {/* Chat Conversation Thread */}
      <div className="ai-chat-thread">
        {visibleMessages.length === 0 ? (
          <div className="ai-welcome-box">
            <div className="ai-welcome-icon" aria-hidden="true">
              <Sparkles size={24} />
            </div>
            <h3>Ask Moodify AI for any mood, language, or moment</h3>
            <p>
              I only recommend real tracks from your Supabase library—never fake
              songs. Pick a prompt below or type your own request.
            </p>

            <div className="ai-prompt-grid">
              {suggestedPrompts.map((item) => (
                <button
                  key={item}
                  type="button"
                  className="ai-prompt-card"
                  onClick={() => onSendPrompt(item)}
                  disabled={loading}
                >
                  <Sparkles size={14} className="ai-prompt-card-icon" />
                  <span>{item}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="ai-messages-list">
            {visibleMessages.map((msg) => {
              const isUser = msg.role === "user";
              const playlist = msg.playlist;
              const isSaved = playlist
                ? savedPlaylistKeys.includes(playlist.key)
                : false;

              return (
                <div
                  key={msg.id}
                  className={`ai-message-row ${
                    isUser ? "is-user" : "is-assistant"
                  }`}
                >
                  <div className="ai-msg-avatar" aria-hidden="true">
                    {isUser ? <User size={16} /> : <Bot size={16} />}
                  </div>

                  <div className="ai-msg-content">
                    <div className="ai-msg-bubble">
                      <p>{msg.content}</p>
                    </div>

                    {playlist && (
                      <div className="ai-playlist-card">
                        <div className="ai-playlist-header">
                          <div>
                            <span className="section-label">
                              AI GENERATED PLAYLIST
                            </span>
                            <h3>{playlist.name}</h3>
                            {playlist.description && (
                              <p className="ai-playlist-desc">
                                {playlist.description}
                              </p>
                            )}
                          </div>

                          {playlist.recommendations.length > 0 && (
                            <div className="ai-playlist-actions">
                              <button
                                type="button"
                                className="moodify-btn moodify-btn-primary"
                                onClick={() =>
                                  onPlaySong(
                                    playlist.recommendations[0],
                                    playlist.recommendations,
                                    playlist.name
                                  )
                                }
                              >
                                <Play size={15} fill="currentColor" />
                                <span>Play First</span>
                              </button>

                              <button
                                type="button"
                                className={`moodify-btn moodify-btn-secondary ${
                                  isSaved ? "btn-saved-playlist" : ""
                                }`}
                                onClick={() => onSavePlaylist(playlist)}
                                disabled={isSaved}
                              >
                                {isSaved ? (
                                  <>
                                    <BookmarkCheck size={15} />
                                    <span>Saved</span>
                                  </>
                                ) : (
                                  <>
                                    <Bookmark size={15} />
                                    <span>Save Playlist</span>
                                  </>
                                )}
                              </button>
                            </div>
                          )}
                        </div>

                        {playlist.recommendations.length > 0 ? (
                          <div className="song-grid ai-playlist-grid">
                            {playlist.recommendations.map((song) => (
                              <SongCard
                                key={song.id}
                                song={song}
                                artistName={
                                  song.artist || getArtistName(song)
                                }
                                moodName={song.mood || getMoodName(song)}
                                language={song.language}
                                isFavorite={isFavorite(song.id)}
                                isCurrent={currentSongId === song.id}
                                onPlay={(selected) =>
                                  onPlaySong(
                                    selected,
                                    playlist.recommendations,
                                    playlist.name
                                  )
                                }
                                onToggleFavorite={onToggleFavorite}
                                onOpenExternal={(selected) =>
                                  onOpenExternal(
                                    selected,
                                    playlist.recommendations,
                                    playlist.name
                                  )
                                }
                                onInspect={onInspectSong}
                                onAddToPlaylist={onAddToPlaylist}
                                reason={song.reason}
                              />
                            ))}
                          </div>
                        ) : (
                          <div className="ai-empty-playlist-note">
                            No matching tracks were found in your current
                            Supabase catalogue for this criteria.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {loading && (
              <div className="ai-message-row is-assistant">
                <div className="ai-msg-avatar" aria-hidden="true">
                  <Bot size={16} />
                </div>
                <div className="ai-msg-content">
                  <div className="ai-msg-bubble ai-typing-bubble">
                    <div className="ai-typing-dots" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                    </div>
                    <span>
                      Moodify AI is curating tracks from your library...
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div ref={threadEndRef} />
          </div>
        )}
      </div>

      {/* Follow-up Quick Prompts */}
      {visibleMessages.length > 0 && !loading && (
        <div className="ai-followups">
          <span className="ai-followup-label">Follow up:</span>
          <div className="ai-suggestions">
            {followUpPrompts.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => onSendPrompt(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="ai-error" role="alert">
          {error}
        </div>
      )}

      {/* Composer */}
      <form className="ai-composer" onSubmit={handleSubmit}>
        <textarea
          rows={1}
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask Moodify AI... e.g. Suggest Telugu romantic songs for a rainy evening"
          maxLength={1000}
          aria-label="Message Moodify AI"
        />
        <button
          type="submit"
          className="moodify-btn moodify-btn-primary ai-send-btn"
          disabled={loading || prompt.trim().length < 2}
        >
          <Send size={16} />
          <span>{loading ? "Curating..." : "Send"}</span>
        </button>
      </form>
    </section>
  );
}

export default AIAssistantPage;
