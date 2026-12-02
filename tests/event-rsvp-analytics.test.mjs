import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import ts from 'typescript'
function load(path,deps={}){const loaded={exports:{}};new Function('require','module','exports',ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(name=>deps[name]??{},loaded,loaded.exports);return loaded.exports}
const core=load('src/lib/portal-analytics/event-rsvp.ts')
const event=(stage,path='guest',slug='event-one',time='2026-11-03T10:00:00Z')=>({event_name:'curated_click',session_id:'s1',occurred_at:time,metadata:{flow:'event_rsvp',eventSlug:slug,stage,path}})
test('RSVP observations deduplicate sessions and keep event/path boundaries',()=>{
 const rows=core.buildRsvpJourneys([event('view','visitor'),event('submit'),event('submit'),event('error'),event('confirmed'),event('submit','member'),event('submit','guest','event-two')])
 assert.equal(rows.length,4);assert.deepEqual(rows.find(r=>r.path==='guest'&&r.eventSlug==='event-one').stages,['submit','error','confirmed'])
})
test('account creation attributes only to latest preceding signup in same session',()=>{
 const rows=core.buildRsvpJourneys([event('signup'),event('signup','guest','event-two','2026-11-03T10:01:00Z'),{event_name:'registration_success',session_id:'s1',occurred_at:'2026-11-03T10:02:00Z',metadata:{}},event('calendar','guest','event-two','2026-11-03T10:03:00Z')])
 assert.equal(rows.find(r=>r.eventSlug==='event-one').signupCompleted,false);assert.equal(rows.find(r=>r.eventSlug==='event-two').signupCompleted,true)
 assert.equal(core.buildRsvpJourneys([event('signup')])[0].signupCompleted,false)
})
test('server RSVP sanitizer discards identity, URLs, raw errors and unexpected metadata',()=>{
 const {sanitizePortalAnalyticsPayload:sanitize}=load('src/lib/portal-analytics/events.ts',{'./event-rsvp':core})
 const safe=sanitize({eventName:'curated_click',sessionId:'s1',pagePath:'/events/rsvp/private-token',referrer:'https://example.com/?email=person@example.com',errorCode:'private failure',metadata:{...event('confirmed').metadata,email:'person@example.com',firstName:'Private',password:'password',rawError:'private failure'}})
 assert.deepEqual(safe.metadata,event('confirmed').metadata);assert.equal(safe.page_path,'/events/event-one');assert.equal(safe.referrer,null);assert.equal(safe.error_code,null)
 assert.equal(sanitize({eventName:'curated_click',sessionId:'s',metadata:{...event('open').metadata,eventSlug:'event?email=person@example.com'}}),null)
})
test('analytics failures never interrupt RSVP and navigation uses beacon with canonical URL',()=>{
 let captured
 const client=load('src/lib/portal-analytics/event-rsvp-client.ts',{'./event-rsvp':core,'./client':{trackPortalEvent(...args){captured=args}}})
 client.trackRsvp('event-one','signup','guest');assert.equal(captured[0],'curated_click');assert.equal(captured[1].referrer,'');assert.equal(captured[2].beacon,true)
 const blocked=load('src/lib/portal-analytics/event-rsvp-client.ts',{'./event-rsvp':core,'./client':{trackPortalEvent(){throw Error('storage blocked')}}})
 assert.doesNotThrow(()=>blocked.trackRsvp('event-one','submit','guest'))
})

test('event totals deduplicate path switches and repeated actions in a session', () => {
 const rows=core.buildRsvpJourneys([
  event('view','visitor'),event('submit','guest'),event('submit','member_login'),
  event('confirmed','member_login'),event('confirmed','member_login'),
  {...event('submit','member'),session_id:'s2'}, {...event('confirmed','member'),session_id:'s2'},
 ])
 const summary=core.summarizeRsvpJourneys(rows)
 assert.equal(summary.sessions,2)
 assert.equal(summary.counts.submit,2)
 assert.equal(summary.counts.confirmed,2)
 assert.equal(summary.success,100)
 assert.equal(summary.counts.view,1)
})
test('member drilldown attributes only authenticated observations, even in shared sessions', () => {
 const rows=core.buildRsvpJourneys([
  event('submit','guest'),
  {...event('confirmed','member_login'),user_id:'member-one'},
  {...event('calendar','member'),user_id:'member-two'},
  {...event('confirmed','member'),session_id:'s2',user_id:'member-one'},
 ])
 const summary=core.summarizeRsvpJourneys(rows)
 assert.equal(summary.members.length,2)
 const first=summary.members.find(m=>m.userId==='member-one')
 assert.equal(first.sessions.size,2)
 assert.equal(first.stages.get('confirmed').size,2)
 assert.equal(first.stages.has('submit'),false)
 assert.equal(first.stages.has('calendar'),false)
 const second=summary.members.find(m=>m.userId==='member-two')
 assert.equal(second.stages.get('calendar').size,1)
 assert.equal(second.stages.has('confirmed'),false)
 assert.equal(JSON.stringify(rows).includes('"session_id"'),false)
})
test('same-session account creation identifies its account without relabeling guest actions', () => {
 const rows=core.buildRsvpJourneys([
  event('signup'),
  {event_name:'registration_success',session_id:'s1',user_id:'new-member',occurred_at:'2026-11-03T11:00:00Z',metadata:{}},
 ])
 const summary=core.summarizeRsvpJourneys(rows)
 assert.equal(summary.accounts,1)
 assert.equal(summary.members[0].accountCreated,true)
 assert.equal(summary.members[0].stages.size,0)
})
test('event cohorts use first retained session observation across paths and keep events separate', () => {
 const rows=core.buildRsvpJourneys([
  event('view','visitor','event-one','2026-11-03T23:59:00Z'),
  event('submit','member_login','event-one','2026-11-04T00:01:00Z'),
  event('submit','guest','event-two','2026-11-04T00:02:00Z'),
 ])
 assert.equal(rows[0].date,rows[1].date)
 assert.equal(rows[1].date,'2026-11-03')
 assert.equal(rows[0].sessionGroup,rows[1].sessionGroup)
 assert.notEqual(rows[0].sessionGroup,rows[2].sessionGroup)
})

test('RSVP report reuses the selected Zoom events by stable portal ID, including historical mappings', () => {
 const journeys = core.buildRsvpJourneys([event('view','visitor','event-one'),event('submit','guest','event-two'),event('view','visitor','unmapped')])
 const inventory = [{id:'p1',slug:'event-one'},{id:'p2',slug:'event-two'},{id:'p3',slug:null}]
 assert.deepEqual(core.rsvpJourneysForEventSelection(journeys,inventory,[{id:'historical-zoom-id',portalEventId:'p1'}]).map(row=>row.eventSlug),['event-one'])
 assert.deepEqual(core.rsvpJourneysForEventSelection(journeys,inventory,[{id:'p2'}]).map(row=>row.eventSlug),['event-two'])
 assert.deepEqual(core.rsvpJourneysForEventSelection(journeys,inventory,[]),[])
 assert.deepEqual(core.rsvpJourneysForEventSelection(journeys,inventory,[{id:'unmatched-title'}]),[])
})

test('join stage is retired: new join observations are rejected and historical rows are ignored', () => {
 assert.equal(core.RSVP_STAGES.includes('join'),false)
 assert.equal(core.rsvpMetadata(event('join').metadata),null)
 const {sanitizePortalAnalyticsPayload:sanitize}=load('src/lib/portal-analytics/events.ts',{'./event-rsvp':core})
 assert.equal(sanitize({eventName:'curated_click',sessionId:'s1',metadata:event('join').metadata}),null)
 const rows=core.buildRsvpJourneys([event('confirmed'),event('join')])
 assert.deepEqual(rows[0].stages,['confirmed'])
 assert.equal('join' in core.summarizeRsvpJourneys(rows).counts,false)
})
test('calendar surface is allowlisted and only kept on calendar observations', () => {
 assert.equal(core.rsvpMetadata({...event('calendar').metadata,surface:'confirmation_modal'}).surface,'confirmation_modal')
 assert.equal(core.rsvpMetadata({...event('calendar').metadata,surface:'landing_card'}).surface,'landing_card')
 assert.equal('surface' in core.rsvpMetadata({...event('calendar').metadata,surface:'somewhere-else'}),false)
 assert.equal('surface' in core.rsvpMetadata({...event('submit').metadata,surface:'confirmation_modal'}),false)
 assert.equal(core.rsvpMetadata(event('modal_open').metadata).stage,'modal_open')
 assert.equal(core.rsvpMetadata(event('modal_close').metadata).stage,'modal_close')
})
const withCalendar=(type,surface,path='guest',session='s1',user_id=null)=>({
 ...event('calendar',path),session_id:session,user_id,
 metadata:{...event('calendar',path).metadata,surface,calendarType:type},
})
test('calendar clicks split by type, keep legacy untyped rows in the total, and count unique members', () => {
 const rows=core.buildRsvpJourneys([
  event('confirmed'),event('modal_open'),withCalendar('google','confirmation_modal'),event('modal_close'),
  {...event('confirmed'),session_id:'s2'},{...event('modal_open'),session_id:'s2'},
  {...event('confirmed','member'),session_id:'s3',user_id:'m1'},withCalendar('outlook','landing_card','member','s3','m1'),
  {...event('calendar','member'),session_id:'s4'},
  {...withCalendar('apple','landing_card','member','s5','m1'),occurred_at:'2026-11-03T10:04:00Z'},
 ])
 const summary=core.summarizeRsvpJourneys(rows)
 assert.equal(summary.counts.calendar,4)
 assert.deepEqual(summary.calendarByType,{google:1,apple:1,outlook:1})
 assert.deepEqual(summary.calendarBySurface,{confirmation_modal:1,landing_card:2})
 assert.equal(summary.memberCalendarClicks,1)
 assert.equal(summary.counts.modal_open,2)
 assert.equal(summary.counts.modal_close,1)
 assert.equal(core.summarizeRsvpJourneys([]).memberCalendarClicks,0)
})
test('already-RSVPed signed-in views are excluded from the Visitor to RSVP denominator', () => {
 const rows=core.buildRsvpJourneys([
  event('view','visitor'),event('confirmed','guest'),
  {...event('view','member'),session_id:'s2',user_id:'m1'},{...event('confirmed','member'),session_id:'s2',user_id:'m1'},
  {...event('view','member'),session_id:'s3',user_id:'m2',metadata:{...event('view','member').metadata,alreadyRsvped:true}},
  {...event('view','member'),session_id:'s4',user_id:'m3'},
  // Confirmed without a page view is left out of this rate.
  {...event('confirmed','guest'),session_id:'s5'},
 ])
 const summary=core.summarizeRsvpJourneys(rows)
 // Eligible visits: s1 (logged-out, confirmed), s2 (signed-in, confirmed), s4 (signed-in, not confirmed). s3 already RSVPed.
 assert.equal(summary.counts.view,4)
 assert.equal(summary.counts.confirmed,3)
 assert.equal(summary.visitorToRsvp,67)
 assert.equal(summary.visitorToRsvpByLanding.visitor,100)
 assert.equal(summary.visitorToRsvpByLanding.member,50)
 assert.equal(core.summarizeRsvpJourneys([]).visitorToRsvp,null)
})
test('alreadyRsvped is allowlisted only on view observations', () => {
 assert.equal(core.rsvpMetadata({...event('view','member').metadata,alreadyRsvped:true}).alreadyRsvped,true)
 assert.equal('alreadyRsvped' in core.rsvpMetadata({...event('view','member').metadata,alreadyRsvped:false}),false)
 assert.equal('alreadyRsvped' in core.rsvpMetadata({...event('confirmed','member').metadata,alreadyRsvped:true}),false)
})
test('calendar type is allowlisted and only kept on calendar observations', () => {
 assert.equal(core.rsvpMetadata({...event('calendar').metadata,calendarType:'google'}).calendarType,'google')
 assert.equal(core.rsvpMetadata({...event('calendar').metadata,calendarType:'apple'}).calendarType,'apple')
 assert.equal(core.rsvpMetadata({...event('calendar').metadata,calendarType:'outlook'}).calendarType,'outlook')
 assert.equal('calendarType' in core.rsvpMetadata({...event('calendar').metadata,calendarType:'yahoo'}),false)
 assert.equal('calendarType' in core.rsvpMetadata({...event('submit').metadata,calendarType:'google'}),false)
})
test('calendar and modal clicks use the tracker with surface and type metadata', () => {
 const calls=[]
 const client=load('src/lib/portal-analytics/event-rsvp-client.ts',{'./event-rsvp':core,'./client':{trackPortalEvent(...args){calls.push(args)}}})
 client.trackRsvp('event-one','calendar','guest',{surface:'confirmation_modal',calendarType:'google'})
 client.trackRsvp('event-one','modal_open','guest')
 assert.equal(calls[0][1].metadata.surface,'confirmation_modal');assert.equal(calls[0][1].metadata.calendarType,'google');assert.equal(calls[0][2].beacon,true)
 assert.equal(calls[1][1].metadata.stage,'modal_open');assert.equal(calls[1][2].beacon,false)
})
test('post-RSVP join instructions point to email (and the portal for members), never a page button', () => {
 const {joinInstructions:copy}=load('src/lib/events/rsvp-confirmation.ts')
 assert.match(copy(true,false,true),/link in your confirmation email.*24 hours and 1 hour/)
 assert.equal(copy(true,false,false),'We’ll email you the join link before the event starts.')
 assert.match(copy(true,true,true),/confirmation email, or from the event page in the portal starting 24 hours before/)
 assert.match(copy(true,true,false),/email you the join link before the event starts\. It will also open on the event page in the portal 24 hours before/)
 assert.doesNotMatch(copy(false,false,false),/join link/)
})

test('calendar option clicks send type and ignore the Add to Calendar opener', () => {
 const calls=[]
 const client=load('src/lib/portal-analytics/event-rsvp-client.ts',{'./event-rsvp':core,'./client':{trackPortalEvent(...args){calls.push(args)}}})
 const button=(id)=>{const el={getAttribute:key=>key==='data-analytics-id'?id:null};return {closest:()=>el}}
 client.trackCalendarClick('event-one','guest','confirmation_modal',button('calendar-google'))
 client.trackCalendarClick('event-one','guest','landing_card',button('Add to Calendar'))
 assert.equal(calls.length,1)
 assert.equal(calls[0][1].metadata.calendarType,'google')
 assert.equal(calls[0][1].metadata.surface,'confirmation_modal')
})
