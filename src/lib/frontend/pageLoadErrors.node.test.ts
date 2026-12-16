import { createPageLoadErrors } from "@/lib/frontend/pageLoadErrors";
import { describe, expect, it, vi } from "vitest";

describe("page load errors", () => {
  it("shows a shared failure once until all affected sources recover", () => {
    const store = createPageLoadErrors();
    const notify = vi.fn();
    store.subscribe(notify);
    store.set("summary", "Region unavailable");
    store.set("details", "Region unavailable");
    expect(store.getSnapshot()).toEqual(["Region unavailable"]);
    expect(notify).toHaveBeenCalledTimes(1);
    store.remove("summary");
    expect(store.getSnapshot()).toEqual(["Region unavailable"]);
    store.set("mythic", "Deeds unavailable");
    expect(store.getSnapshot()).toEqual([
      "Region unavailable",
      "Deeds unavailable",
    ]);
    store.remove("details");
    expect(store.getSnapshot()).toEqual(["Deeds unavailable"]);
    store.remove("mythic");
    expect(store.getSnapshot()).toEqual([]);
  });
});
