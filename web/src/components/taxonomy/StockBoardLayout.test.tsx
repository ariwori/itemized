import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BOARD_GROUP_BY_LOCATION_STORAGE_KEY,
  StockBoardLayout,
  useBoardGrouped,
} from "./StockBoardLayout";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.localStorage.removeItem(BOARD_GROUP_BY_LOCATION_STORAGE_KEY);
});

function rect(left: number, top: number, right: number, bottom: number): DOMRect {
  return {
    left,
    top,
    right,
    bottom,
    width: right - left,
    height: bottom - top,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect;
}

describe("StockBoardLayout", () => {
  it("shows the current date and time and advances at the next minute", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-27T15:34:00Z"));
    const { container } = render(
      <StockBoardLayout name="Kitchen">
        <p>Board content</p>
      </StockBoardLayout>
    );

    const header = container.querySelector("header");
    expect(header).toHaveClass("sticky", "top-0");
    const clockContainer = screen.getByTestId("board-clock-container");
    expect(clockContainer).toHaveClass(
      "fixed",
      "inset-x-0",
      "bottom-0",
      "justify-center",
      "border-t",
      "pt-2.5",
      "pb-[calc(0.625rem+env(safe-area-inset-bottom))]"
    );
    expect(header?.contains(clockContainer)).toBe(false);
    const clock = screen.getByTestId("board-clock");
    expect(clock).toHaveAttribute("datetime", "2026-12-27T15:34:00.000Z");
    expect(clock.textContent).toMatch(/\d{1,2}:\d{2}/);
    expect(screen.queryByTestId("board-clock-separator")).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(60_050);
    });
    expect(clock.getAttribute("datetime")).toMatch(/^2026-12-27T15:35:/);
  });

  it("shows optional footer text before the clock and lets it wrap on narrow screens", () => {
    render(
      <StockBoardLayout name="Kitchen" footerText="Kitchen board">
        <p>Board content</p>
      </StockBoardLayout>
    );

    const footerText = screen.getByText("Kitchen board");
    const clock = screen.getByTestId("board-clock");
    expect(
      footerText.compareDocumentPosition(clock) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(footerText).toHaveClass("min-w-0", "max-w-full", "[overflow-wrap:anywhere]");
    expect(footerText.parentElement).toHaveClass("w-full", "max-w-xl", "flex-wrap", "justify-center");
    expect(clock.parentElement).toHaveClass("whitespace-nowrap");
  });

  it("adds a separator when the footer text and clock share one line", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (this.dataset.testid === "board-footer-text") return rect(0, 0, 80, 16);
      if (this.dataset.testid === "board-clock-group") return rect(88, 0, 168, 16);
      return rect(0, 0, 0, 0);
    });
    render(
      <StockBoardLayout name="Kitchen" footerText="Kitchen board">
        <p>Board content</p>
      </StockBoardLayout>
    );

    expect(screen.getByTestId("board-clock-separator")).toHaveTextContent("·");
  });

  it("omits the footer separator when the text wraps above the clock", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (this.dataset.testid === "board-footer-text") return rect(0, 0, 280, 48);
      if (this.dataset.testid === "board-clock-group") return rect(60, 52, 148, 68);
      return rect(0, 0, 0, 0);
    });
    render(
      <StockBoardLayout name="Kitchen" footerText="Kitchen board">
        <p>Board content</p>
      </StockBoardLayout>
    );

    expect(screen.queryByTestId("board-clock-separator")).not.toBeInTheDocument();
  });

  it("toggles sublocation grouping from the large header icon and remembers the choice", () => {
    function GroupingProbe() {
      return <span>{useBoardGrouped() ? "Grouped" : "Flat"}</span>;
    }

    const { unmount } = render(
      <StockBoardLayout name="Kitchen">
        <GroupingProbe />
      </StockBoardLayout>
    );
    const toggle = screen.getByTestId("board-group-toggle");
    expect(toggle).toHaveAttribute("aria-label", "Group by sublocation");
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText("Flat")).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(toggle).toHaveClass("bg-indigo-600");
    expect(screen.getByText("Grouped")).toBeInTheDocument();
    expect(window.localStorage.getItem(BOARD_GROUP_BY_LOCATION_STORAGE_KEY)).toBe("grouped");

    unmount();
    render(
      <StockBoardLayout name="Kitchen">
        <GroupingProbe />
      </StockBoardLayout>
    );
    expect(screen.getByTestId("board-group-toggle")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Grouped")).toBeInTheDocument();
  });
});
