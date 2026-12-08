import { describe, expect, it } from "vitest";

import { parseSteamXml } from "@/lib/steam";
import { getMemberBySlug, members } from "@/lib/team-data";

describe("team-data helpers", () => {
  it("gives every member a unique slug", () => {
    const slugs = new Set(members.map((m) => m.slug));
    expect(slugs.size).toBe(members.length);
  });

  it("finds a member by slug", () => {
    const swaka = getMemberBySlug("swaka");
    expect(swaka?.name).toBe("swaka");
    expect(getMemberBySlug("non-existent-player")).toBeUndefined();
  });

  it("parses public Steam XML with actual game hours", () => {
    const sampleXml = `
      <profile>
        <steamID64>76561197960435530</steamID64>
        <steamID><![CDATA[Robin]]></steamID>
        <onlineState>in-game</onlineState>
        <stateMessage><![CDATA[In-Game<br/>ROB RUN]]></stateMessage>
        <privacyState>public</privacyState>
        <avatarFull><![CDATA[https://example.com/avatar.jpg]]></avatarFull>
        <hoursPlayed2Wk>24.5</hoursPlayed2Wk>
        <mostPlayedGames>
          <mostPlayedGame>
            <gameName><![CDATA[Counter-Strike 2]]></gameName>
            <hoursPlayed>24.5</hoursPlayed>
            <hoursOnRecord>1,420.5</hoursOnRecord>
            <gameIcon><![CDATA[https://example.com/cs2.jpg]]></gameIcon>
          </mostPlayedGame>
        </mostPlayedGames>
      </profile>
    `;
    const parsed = parseSteamXml(sampleXml, "https://steamcommunity.com/id/robin");
    expect("error" in parsed).toBe(false);
    if (!("error" in parsed)) {
      expect(parsed.personaName).toBe("Robin");
      expect(parsed.onlineState).toBe("in-game");
      expect(parsed.stateMessage).toBe("In-Game · ROB RUN");
      expect(parsed.recentGames[0]?.game).toBe("Counter-Strike 2");
      expect(parsed.recentGames[0]?.recentHours).toBe(24.5);
      expect(parsed.recentGames[0]?.totalHours).toBe(1420.5);
    }
  });
});
