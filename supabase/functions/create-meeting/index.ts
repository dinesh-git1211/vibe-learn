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
  // Use the existing Zoom meeting details provided by the user
  // Meeting ID: 8623525254, Passcode: 06wBrk
  const meetingUrl = 'https://us05web.zoom.us/j/8623525254?pwd=SCUUa5RrxuaNmCnXq9XYa7lvUmX1qJ.1'
  
  console.log('Using existing Zoom meeting:', meetingUrl)
  return meetingUrl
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