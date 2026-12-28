import "@connorjohnlind/midi/theme.css";
import "./app.css";
import "./preview.css";

// One clip at a time.
document.addEventListener(
  "play",
  (event) => {
    for (const video of document.querySelectorAll("video")) if (video !== event.target) video.pause();
  },
  true,
);
