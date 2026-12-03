export type ProposedExercise={exercise_type:"strength"|"functional"|"cardio";primary_muscle:string;equipment:string;mechanics:string;level:"beginner"|"intermediate"|"advanced";description:string|null};
export type PrescriptionExercise={exercise_id:string|null;exercise_name:string;sets:number;reps_min:number;reps_max:number;weight_kg:number|null;rest_seconds:number;notes:string|null;new_exercise?:ProposedExercise};
export type PrescriptionWorkout={name:string;objective:string|null;days_of_week:number[];estimated_duration_minutes:number;notes:string|null;exercises:PrescriptionExercise[]};
export type Prescription={schema_version:"1.0";source:"chatgpt_prescription";prescription_id:string;revision:number;title:string;notes:string|null;workouts:PrescriptionWorkout[]};
export type CatalogExercise={id:string;name:string;is_system:boolean;user_id:string|null;exercise_type:string;archived_at:string|null;equipment?:string|null;primary_muscle?:string|null};
export function parsePrescription(raw:string):Prescription;
export function normalizeExerciseName(s:string):string;
export function resolveExercise(e:PrescriptionExercise,catalog:CatalogExercise[],owner:string):{status:"matched";id:string}|{status:"review_required";reason:string};
