"use client";

import { Modal } from "@/components/ui";

interface KeyboardShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUT_ITEMS: Array<{ keys: string[]; description: string }> = [
  { keys: ["Space", "K"], description: "Play or pause video" },
  { keys: ["J"], description: "Rewind 10 seconds" },
  { keys: ["L"], description: "Forward 10 seconds" },
  { keys: ["←", "→"], description: "Seek back or forward 5 seconds" },
  { keys: ["M"], description: "Mute or unmute audio" },
  { keys: ["F"], description: "Toggle fullscreen" },
  { keys: ["0–9"], description: "Jump to 0%–90% of video" },
  { keys: ["?"], description: "Open keyboard shortcuts" },
];

export default function KeyboardShortcutsModal({
  open,
  onClose,
}: KeyboardShortcutsModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Keyboard shortcuts"
      description="Works whenever focus is not inside a text field or dropdown."
    >
      <ul className="mt-4 divide-y divide-white/[0.06]">
        {SHORTCUT_ITEMS.map((item) => (
          <li
            key={item.description}
            className="flex items-center justify-between gap-3 py-2.5 text-xs"
          >
            <span className="text-veyro-secondary">{item.description}</span>
            <span className="flex shrink-0 items-center gap-1">
              {item.keys.map((keyLabel) => (
                <kbd
                  key={keyLabel}
                  className="rounded-md border border-white/15 bg-veyro-bg px-2 py-1 font-mono text-[11px] font-semibold text-white"
                >
                  {keyLabel}
                </kbd>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
