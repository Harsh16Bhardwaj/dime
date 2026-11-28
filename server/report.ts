import { Store } from "./store";
const store = new Store(process.env.DATABASE_URL!);
const synthetic = process.argv.includes("--synthetic");
const populationFilter = synthetic ? "u.email LIKE '%@example.test'" : "u.email NOT LIKE '%@example.test'";
try {
  const groups = await store.all(`WITH people AS (
 SELECT p.user_id,p.data::jsonb->'marketCohort' AS cohort,(p.data::jsonb->>'balance')::numeric AS balance,p.wins,p.losses,p.draws FROM dime.profiles p JOIN dime.users u ON u.id=p.user_id WHERE ${populationFilter}
 ), events AS (
 SELECT user_id,bool_or(type='market_exposed') AS exposed,
 count(*) FILTER(WHERE type IN('part-purchased','blade-purchased','offer-purchased')) AS purchases,
 coalesce(sum((data::jsonb->>'credits')::numeric) FILTER(WHERE type IN('part-purchased','blade-purchased','offer-purchased')),0) AS spend,
 count(*) FILTER(WHERE type='match_completed') AS matches
 ,count(*) FILTER(WHERE type='offer_viewed') AS offer_views
 ,coalesce(sum((data::jsonb->>'credits')::numeric) FILTER(WHERE type='match_completed'),0) AS earned
 FROM dime.telemetry GROUP BY user_id
 ) SELECT cohort->>'source' AS source,cohort->>'roster' AS roster,cohort->>'economy' AS economy,
 coalesce(cohort->>'featuredOffer','legacy-default') AS featured_offer,
 coalesce(cohort->>'featuredSource','legacy-default') AS featured_source,
 count(*)::int AS accounts,count(*) FILTER(WHERE exposed)::int AS exposed,
 count(*) FILTER(WHERE offer_views>0)::int AS deal_viewers,
 coalesce(sum(offer_views),0)::int AS distinct_offer_views,
 count(*) FILTER(WHERE purchases>0)::int AS buyers,coalesce(sum(purchases),0)::int AS purchases,
 coalesce(sum(spend),0)::int AS credits_spent,coalesce(sum(matches),0)::int AS matches,
 coalesce(sum(earned),0)::int AS match_credits_earned,coalesce(sum(balance),0)::int AS credits_remaining,
 round(100.0*count(*) FILTER(WHERE purchases>0)/nullif(count(*),0),1) AS buyer_percent
 FROM people LEFT JOIN events USING(user_id) GROUP BY cohort->>'source',cohort->>'roster',cohort->>'economy',coalesce(cohort->>'featuredOffer','legacy-default'),coalesce(cohort->>'featuredSource','legacy-default') ORDER BY 1,2,3`);
  const offers = await store.all(`SELECT cohort::jsonb->>'source' AS source,
    coalesce(cohort::jsonb->>'featuredOffer','legacy-default') AS featured_offer,
    coalesce(cohort::jsonb->>'featuredSource','legacy-default') AS featured_source,
    data::jsonb->>'offerId' AS offer_id,
    count(*) FILTER(WHERE type='offer_viewed')::int AS viewers,
    count(*) FILTER(WHERE type='offer-purchased')::int AS claims,
    coalesce(sum((data::jsonb->>'credits')::numeric) FILTER(WHERE type='offer-purchased'),0)::int AS credits_spent
    FROM dime.telemetry t JOIN dime.users u ON u.id=t.user_id WHERE ${populationFilter} AND type IN('offer_viewed','offer-purchased')
    GROUP BY 1,2,3,4 ORDER BY 1,2,3,4`);
  console.log(
    JSON.stringify(
      {
        at: new Date().toISOString(),
        population:
          synthetic ? "SYNTHETIC test accounts only; never player evidence" : "registered players; reserved example.test fixtures excluded; preview/fallback separated from live Flagsmith",
        note: "Descriptive counts only. Do not infer causality or significance from these totals.",
        groups,
        offers,
      },
      null,
      2,
    ),
  );
} finally {
  await store.close();
}
