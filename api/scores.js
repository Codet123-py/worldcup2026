// api/scores.js  — Vercel Serverless Function
// Proxies API-Football so the browser avoids CORS errors
export default async function handler(req, res) {
  // Allow requests from your own site only
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET");

  const RAPIDAPI_KEY = "dd2fd2ad2dmshbbb5c1df990f612p136a73jsn0c3ea9dc9bb6";
  const today = new Date().toISOString().split("T")[0];

  try {
    // Fetch live fixtures
    const [liveRes, todayRes] = await Promise.all([
      fetch("https://api-football-v1.p.rapidapi.com/v3/fixtures?live=all", {
        headers: {
          "X-RapidAPI-Key":  RAPIDAPI_KEY,
          "X-RapidAPI-Host": "api-football-v1.p.rapidapi.com",
        },
      }),
      fetch(`https://api-football-v1.p.rapidapi.com/v3/fixtures?league=1&season=2026&date=${today}`, {
        headers: {
          "X-RapidAPI-Key":  RAPIDAPI_KEY,
          "X-RapidAPI-Host": "api-football-v1.p.rapidapi.com",
        },
      }),
    ]);

    const [liveData, todayData] = await Promise.all([
      liveRes.json(),
      todayRes.json(),
    ]);

    const allFixtures = [
      ...(liveData?.response  || []),
      ...(todayData?.response || []),
    ];

    // Build a clean score map
    const scores = {};
    allFixtures.forEach(f => {
      const home   = f.teams?.home?.name;
      const away   = f.teams?.away?.name;
      const hGoal  = f.goals?.home;
      const aGoal  = f.goals?.away;
      const status = f.fixture?.status?.short;
      const mins   = f.fixture?.status?.elapsed;
      if (home && away) {
        scores[`${home}-${away}`] = { hGoal, aGoal, status, mins };
      }
    });

    res.status(200).json({ ok: true, scores, updatedAt: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}
