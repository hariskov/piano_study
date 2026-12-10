import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { useSpaceKey } from "./spaceKey";

function Pressing({ action }: { action: () => void }) {
  useSpaceKey(action);
  return (
    <>
      <input aria-label="Name" />
      <button type="button">Other</button>
    </>
  );
}

function press(target: EventTarget, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

describe("useSpaceKey", () => {
  it("runs the action on Space and keeps the key from scrolling or pressing a button", () => {
    const action = vi.fn();
    const { getByRole } = render(<Pressing action={action} />);

    const event = press(getByRole("button"));
    const release = new KeyboardEvent("keyup", { key: " ", code: "Space", bubbles: true, cancelable: true });
    getByRole("button").dispatchEvent(release);

    expect(action).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
    expect(release.defaultPrevented).toBe(true);
  });

  it("leaves Space alone while typing, held down or with another key", () => {
    const action = vi.fn();
    const { getByLabelText } = render(<Pressing action={action} />);

    press(getByLabelText("Name"));
    press(document.body, { repeat: true });
    press(document.body, { ctrlKey: true });
    press(document.body, { key: "a", code: "KeyA" });

    expect(action).not.toHaveBeenCalled();
  });
});
