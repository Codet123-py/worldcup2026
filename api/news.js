// api/news.js  — Vercel Serverless Function
// Proxies Real-Time News Data API so the browser avoids CORS errors
export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET");

  const RAPIDAPI_KEY = "dd2fd2ad2dmshbbb5c1df990f612p136a73jsn0c3ea9dc9bb6";

  try {
    const response = await fetch(
      "https://real-time-news-data.p.rapidapi.com/search?query=FIFA+World+Cup+2026&limit=12&country=US&lang=en",
      {
        headers: {
          "X-RapidAPI-Key":  RAPIDAPI_KEY,
          "X-RapidAPI-Host": "real-time-news-data.p.rapidapi.com",
        },
      }
    );

    const data = await response.json();

    const articles = (data?.data || []).map(a => ({
      tag:  "📰 NEWS",
      text: a.title,
      url:  a.link  || "#",
    }));

    res.status(200).json({ ok: true, articles, updatedAt: new Date().toISOString() });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}
