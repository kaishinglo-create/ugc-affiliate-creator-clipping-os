import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

const html = readFileSync("public/index.html", "utf8");
const js = readFileSync("public/dashboard.js", "utf8");
describe("Owner Cockpit P0 contracts", () => {
  it("preserves the legacy navigation and single application runtime", () => {
    for (const view of ["setup","overview","radar","creators","campaigns","scripts","clipping","youtube","phaseg","content","calendar","analytics","agents","integrations","api-integrations","ai-chat","agent-browser"]) {
      expect(html).toContain('class="nav" data-view="' + view + '"');
    }
    expect(html).toContain('id="radar-count"');
    expect(html.match(/src="\/app\.js"/g)).toHaveLength(1);
    expect(html.indexOf('src="/dashboard.js"')).toBeLessThan(html.indexOf('src="/app.js"'));
  });
  it("executes presentation helpers without a second runtime and fails closed on unknown STOP", () => {
    const markup = runInNewContext(js + '\nownerCockpit.overview(null, String)');
    expect(markup).toContain("STOP-Status unbekannt");
    expect(markup).toContain("UNBEKANNT");
    expect(markup).toContain("Amazon KDP · GEPLANT");
  });
  it("does not display another workspace's STOP state", () => {
    const elements = Object.fromEntries(["owner-workspace","owner-stop","owner-health"].map(id => [id, { textContent: "", dataset: {} }]));
    runInNewContext(js + '\nownerCockpit.shell(true, {id:"a",name:"A"}, {workspaceId:"b",stop:{active:false}})', { document: { getElementById: (id: string) => elements[id], querySelector: () => null } });
    expect(elements["owner-stop"].textContent).toBe("STOP: UNBEKANNT");
  });
});
