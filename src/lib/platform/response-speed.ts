// Eager endpointing with learner interruption retained. Used in creation and updates.
export const TEACHER_CONVERSATIONAL_FLOW = {
  turn_detection_model: 'sparrow-2',
  turn_taking_patience: 'low',
  pal_interruptibility: 'high',
  idle_engagement: 'patient',
} as const;
