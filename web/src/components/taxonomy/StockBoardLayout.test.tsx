import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StockBoardLayout } from "./StockBoardLayout";

afterEach(() => {
  vi.useRealTimers();
});

describe("StockBoardLayout", () => {
  it("shows the current date and time and advances at the next minute", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-27T15:34:00Z"));
    const { container } = render(
      <StockBoardLayout name="Kitchen">
        <p>Board content</p>
      </StockBoardLayout>
    );

    expect(container.querySelector("header")).toHaveClass("sticky", "top-0");
    const clock = screen.getByTestId("board-clock");
    expect(clock).toHaveAttribute("datetime", "2026-12-27T15:34:00.000Z");
    expect(clock.textContent).toMatch(/\d{1,2}:\d{2}/);

    act(() => {
      vi.advanceTimersByTime(60_050);
    });
    expect(clock.getAttribute("datetime")).toMatch(/^2026-12-27T15:35:/);
  });
});
