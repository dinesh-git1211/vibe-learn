import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const body = await req.json();
    console.log('Zoom webhook received:', body);

    const { event, payload } = body;

    // Handle different Zoom events
    switch (event) {
      case 'meeting.participant_joined':
        await handleParticipantJoined(supabase, payload);
        break;
      case 'meeting.participant_left':
        await handleParticipantLeft(supabase, payload);
        break;
      case 'meeting.started':
        await handleMeetingStarted(supabase, payload);
        break;
      case 'meeting.ended':
        await handleMeetingEnded(supabase, payload);
        break;
      default:
        console.log('Unhandled event type:', event);
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Zoom webhook error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});

async function handleParticipantJoined(supabase: any, payload: any) {
  const { object } = payload;
  const { uuid: meetingId, participant } = object;

  console.log('Participant joined:', participant.user_name, 'in meeting:', meetingId);

  // Find the session associated with this meeting
  const { data: session } = await supabase
    .from('sessions')
    .select('id')
    .eq('meeting_id', meetingId)
    .eq('is_active', true)
    .single();

  if (session) {
    // Add or update participant
    const { error } = await supabase
      .from('students')
      .upsert({
        session_id: session.id,
        name: participant.user_name || 'Unknown Participant',
        student_identifier: participant.id || participant.user_id,
        is_connected: true,
        zoom_participant_id: participant.id,
        zoom_user_id: participant.user_id
      }, {
        onConflict: 'session_id,student_identifier'
      });

    if (error) {
      console.error('Error adding participant:', error);
    }
  }
}

async function handleParticipantLeft(supabase: any, payload: any) {
  const { object } = payload;
  const { uuid: meetingId, participant } = object;

  console.log('Participant left:', participant.user_name, 'from meeting:', meetingId);

  // Find the session and update participant status
  const { data: session } = await supabase
    .from('sessions')
    .select('id')
    .eq('meeting_id', meetingId)
    .eq('is_active', true)
    .single();

  if (session) {
    const { error } = await supabase
      .from('students')
      .update({ is_connected: false })
      .eq('session_id', session.id)
      .eq('zoom_participant_id', participant.id);

    if (error) {
      console.error('Error updating participant:', error);
    }
  }
}

async function handleMeetingStarted(supabase: any, payload: any) {
  const { object } = payload;
  console.log('Meeting started:', object.uuid);

  // Update session with meeting info if exists
  const { error } = await supabase
    .from('sessions')
    .update({
      meeting_id: object.uuid,
      meeting_started_at: new Date().toISOString()
    })
    .eq('is_active', true)
    .is('meeting_id', null);

  if (error) {
    console.error('Error updating session with meeting info:', error);
  }
}

async function handleMeetingEnded(supabase: any, payload: any) {
  const { object } = payload;
  console.log('Meeting ended:', object.uuid);

  // Mark all participants as disconnected
  const { data: session } = await supabase
    .from('sessions')
    .select('id')
    .eq('meeting_id', object.uuid)
    .single();

  if (session) {
    const { error } = await supabase
      .from('students')
      .update({ is_connected: false })
      .eq('session_id', session.id);

    if (error) {
      console.error('Error disconnecting participants:', error);
    }
  }
}