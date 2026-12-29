import { expect, it } from "vitest";
import { scenePath } from "./sitePath";

it.each([
  ["/OS-03-P", "/"],
  ["/OS-03-P/", "/"],
  ["/OS-03-P/robot/", "/robot"],
  ["/OS-03-P/atlas", "/atlas"],
  ["/robot/", "/robot"],
  ["/OS-03-Plus/atlas/", "/OS-03-Plus/atlas"]
])("normalizes the scene route for %s", (browserPath, expected) => {
  expect(scenePath(browserPath, "/OS-03-P")).toBe(expected);
});

it("also handles a site at the origin root", () => {
  expect(scenePath("/", "")).toBe("/");
  expect(scenePath("/atlas", "")).toBe("/atlas");
});
