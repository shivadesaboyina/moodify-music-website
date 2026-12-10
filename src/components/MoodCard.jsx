import { Play } from "lucide-react";

function MoodCard({ mood, isSelected, songCount, onSelect, onPlayMood }) {
  const Icon = mood.icon;

  return (
    <div
      className={`mood-card mood-theme-${mood.key} ${
        isSelected ? "selected" : ""
      }`}
      onClick={() => onSelect(mood.name)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(mood.name);
        }
      }}
      aria-pressed={isSelected}
    >
      <div className="mood-artwork-glow" aria-hidden="true" />

      <div className="mood-card-top">
        <div className="mood-icon-badge" aria-hidden="true">
          <Icon size={22} strokeWidth={2.1} />
        </div>

        <button
          type="button"
          className="mood-play-btn"
          title={`Play ${mood.name} songs`}
          aria-label={`Play ${mood.name} songs`}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(mood.name);
            onPlayMood(mood.name);
          }}
        >
          <Play size={16} fill="currentColor" />
        </button>
      </div>

      <div className="mood-text">
        <strong>{mood.name}</strong>
        <span>{mood.subtitle}</span>
      </div>

      <div className="mood-footer">
        <span className="mood-count">
          {songCount} {songCount === 1 ? "track" : "tracks"}
        </span>
        {isSelected && <span className="mood-active-pill">Active</span>}
      </div>
    </div>
  );
}

export default MoodCard;
