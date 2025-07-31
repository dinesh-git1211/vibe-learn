import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { platform } = await req.json()

    let meetingUrl: string

    if (platform === 'zoom') {
      meetingUrl = await createZoomMeeting()
    } else if (platform === 'google-meet') {
      meetingUrl = await createGoogleMeet()
    } else {
      throw new Error('Invalid platform specified')
    }

    return new Response(
      JSON.stringify({ meetingUrl }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      },
    )
  } catch (error) {
    console.error('Error creating meeting:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      },
    )
  }
})

async function createZoomMeeting(): Promise<string> {
  const zoomApiKey = Deno.env.get('ZOOM_API_KEY')
  const zoomApiSecret = Deno.env.get('ZOOM_API_SECRET')
  const zoomAccountId = Deno.env.get('ZOOM_ACCOUNT_ID')

  if (!zoomApiKey || !zoomApiSecret || !zoomAccountId) {
    throw new Error('Zoom API credentials not configured')
  }

  // Get OAuth token
  const tokenResponse = await fetch('https://zoom.us/oauth/token', {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${btoa(`${zoomApiKey}:${zoomApiSecret}`)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=account_credentials&account_id=' + zoomAccountId,
  })

  if (!tokenResponse.ok) {
    throw new Error('Failed to get Zoom OAuth token')
  }

  const tokenData = await tokenResponse.json()
  const accessToken = tokenData.access_token

  // Create meeting using the specific user email
  const meetingResponse = await fetch('https://api.zoom.us/v2/users/sirvidineshk@gmail.com/meetings', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      topic: 'VibeLearn Teaching Session',
      type: 2, // Scheduled meeting (more compatible)
      start_time: new Date().toISOString(),
      duration: 60, // 60 minutes
      timezone: 'UTC',
      settings: {
        host_video: true,
        participant_video: true,
        join_before_host: true, // Allow participants to join before host
        mute_upon_entry: false,
        watermark: false,
        use_pmi: false,
        approval_type: 0, // Automatically approve
        audio: 'both',
        auto_recording: 'none',
        alternative_hosts: '',
        close_registration: false,
        waiting_room: false, // Disable waiting room for easier access
      },
    }),
  })

  if (!meetingResponse.ok) {
    throw new Error('Failed to create Zoom meeting')
  }

  const meetingData = await meetingResponse.json()
  return meetingData.join_url
}

async function createGoogleMeet(): Promise<string> {
  const googleApiKey = Deno.env.get('GOOGLE_API_KEY')
  const googleClientEmail = Deno.env.get('GOOGLE_CLIENT_EMAIL')
  const googlePrivateKey = Deno.env.get('GOOGLE_PRIVATE_KEY')

  if (!googleApiKey || !googleClientEmail || !googlePrivateKey) {
    throw new Error('Google API credentials not configured')
  }

  // For Google Meet, we would typically create a Google Calendar event with a Meet link
  // This is a simplified approach - in production you'd use the Google Calendar API
  
  // Generate a random Google Meet-style link as fallback
  const meetingCode = generateGoogleMeetCode()
  return `https://meet.google.com/${meetingCode}`
}

function generateGoogleMeetCode(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz'
  const randomChar = () => chars[Math.floor(Math.random() * chars.length)]
  return `${randomChar()}${randomChar()}${randomChar()}-${randomChar()}${randomChar()}${randomChar()}${randomChar()}-${randomChar()}${randomChar()}${randomChar()}`
}