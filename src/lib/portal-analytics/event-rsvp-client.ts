"use client"
import { trackPortalEvent } from './client'
import { rsvpMetadata, type CalendarSurface, type CalendarType, type RsvpPath, type RsvpStage } from './event-rsvp'

export type RsvpTrackOptions = {
  surface?: CalendarSurface
  calendarType?: CalendarType
  alreadyRsvped?: boolean
}

export function trackRsvp(slug:string,stage:RsvpStage,path:RsvpPath,options?:RsvpTrackOptions) {
  const metadata=rsvpMetadata({flow:'event_rsvp',eventSlug:slug,stage,path,...options})
  if(!metadata)return
  try {
    trackPortalEvent('curated_click',{pagePath:'/events/'+slug,pageTitle:'Event RSVP',referrer:'',targetId:null,targetLabel:null,metadata},{beacon:stage==='signup'||stage==='calendar'})
  } catch { /* Storage/analytics failures must never block RSVP or navigation. */ }
}

/** Records a calendar option click. The "Add to Calendar" opener is ignored. */
export function trackCalendarClick(slug:string,path:RsvpPath,surface:CalendarSurface,target:EventTarget | null) {
  const button=(target as HTMLElement | null)?.closest?.("button")
  const id=button?.getAttribute("data-analytics-id")
  const calendarType=id?.startsWith("calendar-") ? id.slice("calendar-".length) : undefined
  if(calendarType!=="google" && calendarType!=="apple" && calendarType!=="outlook") return
  trackRsvp(slug,"calendar",path,{surface,calendarType})
}
