/** Plain-language explanation of what connecting with a trainer grants. */
export function TrainerAccessNote({ trainerName }: { trainerName: string }) {
  return (
    <p className="text-xs text-gray-400">
      {trainerName} will be able to view your workout history and progress, and assign plans and routines to you.
      Their plans are view-only for you, and your own routines and history stay yours. You can disconnect anytime
      from your Profile.
    </p>
  )
}
