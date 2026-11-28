import {Store} from './store';
const store=new Store(process.env.DATABASE_URL!);
try{
 const groups=await store.all(`WITH people AS (
 SELECT p.user_id,p.data::jsonb->'marketCohort' AS cohort,p.wins,p.losses,p.draws FROM dime.profiles p
 ), events AS (
 SELECT user_id,bool_or(type='market_exposed') AS exposed,
 count(*) FILTER(WHERE type IN('part-purchased','blade-purchased')) AS purchases,
 coalesce(sum((data::jsonb->>'credits')::numeric) FILTER(WHERE type IN('part-purchased','blade-purchased')),0) AS spend,
 count(*) FILTER(WHERE type='match_completed') AS matches
 FROM dime.telemetry GROUP BY user_id
 ) SELECT cohort->>'source' AS source,cohort->>'roster' AS roster,cohort->>'economy' AS economy,
 count(*)::int AS accounts,count(*) FILTER(WHERE exposed)::int AS exposed,
 count(*) FILTER(WHERE purchases>0)::int AS buyers,coalesce(sum(purchases),0)::int AS purchases,
 coalesce(sum(spend),0)::int AS credits_spent,coalesce(sum(matches),0)::int AS matches,
 round(100.0*count(*) FILTER(WHERE purchases>0)/nullif(count(*),0),1) AS buyer_percent
 FROM people LEFT JOIN events USING(user_id) GROUP BY cohort->>'source',cohort->>'roster',cohort->>'economy' ORDER BY 1,2,3`);
 console.log(JSON.stringify({at:new Date().toISOString(),population:'registered accounts; preview/fallback separated from live Flagsmith',note:'Descriptive counts only. Do not infer causality or significance from these totals.',groups},null,2));
}finally{await store.close();}
