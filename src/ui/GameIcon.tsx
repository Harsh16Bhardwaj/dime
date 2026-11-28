export function GameIcon({name}:{name:string}) {
 const paths:Record<string,string>={
 home:'M3 11 12 3l9 8M6 10v11h12V10M10 21v-7h4v7',
 workshop:'m14 4 6 6M3 21l8-8M14 3a6 6 0 0 0-7 8l-4 4 6 6 4-4a6 6 0 0 0 8-7l-5 3-5-5 3-5Z',
 arena:'m4 3 7 7-3 3-6-7 2-3Zm16 0-7 7 3 3 6-7-2-3ZM3 21l8-8m10 8-8-8M2 16l6 6m8 0 6-6',
 market:'M3 8h18l-2-5H5L3 8Zm1 0v13h16V8M9 21v-7h6v7',
 results:'M7 3h10v7a5 5 0 0 1-10 0V3Zm0 2H3v4a4 4 0 0 0 4 4m10-8h4v4a4 4 0 0 1-4 4M12 15v6m-5 0h10',
 heat:'M13 2c2 6-3 7-1 11 1-2 3-2 3-5 7 6 6 14-3 14S2 12 8 7c-1 6 4 4 5-5Z',
 core:'m12 2 8 5v10l-8 5-8-5V7l8-5Zm0 5 4 3v5l-4 2-4-2v-5l4-3Z',
 arrow:'M4 12h16m-6-6 6 6-6 6',
 };
 return <svg className="game-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={paths[name]??paths.core}/></svg>;
}
