// Shapes of the data returned by the back end API.

export type DashboardData = {
  gym: { Name: string; Location: string } | null
  stats: {
    members: number
    trainers: number
    rooms: number
    revenue: number
    members_without_training_plan: number
    equipment_under_repair: number
    trainers_without_clients: number
    members_never_used_a_room: number
  }
  revenue_by_month: { month: string; total: number }[]
  top_members: { Member_ID: number; Name: string; Total: number }[]
}

export type MemberRow = {
  Member_ID: number
  First_Name: string
  Last_Name: string
  Email: string
  Phone_Number: string
  Membership_Start_Date: string
  Membership_Plan_ID: number
  Training_Plan_ID: number | null
  Payment_Method_ID: number
  Membership_Plan: string
  Duration_Months: number
  Membership_End_Date: string
  Training_Plan: string | null
  Payment_Method: string
  Current_Trainers: string | null
  Total_Paid: number
}

export type TrainerHistoryRow = {
  Assignment_ID: number
  Trainer_ID: number
  Trainer_Name: string
  Start_Date: string
  End_Date: string | null
}

export type TrainerRow = {
  Trainer_ID: number
  First_Name: string
  Last_Name: string
  Specialization: string
  Phone_Number: string
  Email: string | null
  Status: 'invited' | 'active' | null
  Current_Clients: number
  Shifts: string | null
}

export type AssignmentRow = {
  Assignment_ID: number
  Start_Date: string
  End_Date: string | null
  Trainer_ID: number
  Trainer_Name: string
  Member_ID: number
  Member_Name: string
}

export type ShiftRow = { Shift_ID: number; Day_Of_Week: string; Start_Time: string; End_Time: string }

export type MembershipPlanRow = {
  Membership_Plan_ID: number
  Plan_Name: string
  Duration_Months: number
  Price: number
  Subscribers: number
}

export type TrainingPlanRow = {
  Training_Plan_ID: number
  Plan_Name: string
  Price: number
  Description: string
  Subscribers: number
}

export type PlansData = { membership_plans: MembershipPlanRow[]; training_plans: TrainingPlanRow[] }

export type PaymentRow = {
  Payment_ID: number
  Member_ID: number
  First_Name: string
  Last_Name: string
  Amount: number
  Payment_Date: string
  Method_Name: string
}

export type PaymentTotalRow = { Member_ID: number; First_Name: string; Last_Name: string; Total: number }
export type PaymentMethodRow = { Payment_Method_ID: number; Method_Name: string; Accepted: number }

export type EquipmentRow = {
  Equipment_ID: number
  Equipment_Name: string
  Category: string
  Maintenance_Status: string
  Room_ID: number
}

export type RoomRow = { Room_ID: number; Room_Name: string; Capacity: number; equipment: EquipmentRow[] }

export type UsageData = {
  log: { Access_ID: number; Access_DateTime: string; Room_Name: string; Member_Name: string }[]
  used_every_room: { Member_ID: number; First_Name: string; Last_Name: string }[]
}

export type CompareData = {
  either: { Member_ID: number; First_Name: string; Last_Name: string }[]
  both: { Member_ID: number; First_Name: string; Last_Name: string }[]
}

// ---- trainer ----

export type TrainerProfile = {
  Trainer_ID: number
  First_Name: string
  Last_Name: string
  Specialization: string
  Phone_Number: string
  Gym_Name: string
  Gym_Location: string
}

export type TrainerMemberRow = {
  Assignment_ID: number
  Start_Date: string
  End_Date: string | null
  Is_Current: boolean
  Member_ID: number
  First_Name: string
  Last_Name: string
  Email: string
  Phone_Number: string
  Training_Plan: string | null
}

// ---- member ----

export type MemberOverview = {
  member: {
    Member_ID: number
    First_Name: string
    Last_Name: string
    Email: string
    Phone_Number: string
    Membership_Start_Date: string
    Gym_Name: string
    Gym_Location: string
    Membership_Plan: string
    Duration_Months: number
    Membership_Price: number
    Membership_End_Date: string
    Gender: string | null
    QR_Token: string
    Training_Plan: string | null
    Training_Price: number | null
    Training_Description: string | null
    Payment_Method: string
    Total_Paid: number
  }
  current_trainers: { Assignment_ID: number; Trainer_Name: string; Specialization: string; Start_Date: string; End_Date: string | null }[]
  trainer_history: { Assignment_ID: number; Trainer_Name: string; Specialization: string; Start_Date: string; End_Date: string | null }[]
}

export type MyPaymentRow = { Payment_ID: number; Amount: number; Payment_Date: string; Method_Name: string }
export type VisitRow = { Access_ID: number; Access_DateTime: string; Exit_DateTime: string | null; Room_Name: string }

// ---- public (sign-up form) ----

export type GymOption = { Gym_ID: number; Name: string; Location: string }

export type GymOptions = {
  membership_plans: { Membership_Plan_ID: number; Plan_Name: string; Duration_Months: number; Price: number }[]
  training_plans: { Training_Plan_ID: number; Plan_Name: string; Price: number; Description: string }[]
  payment_methods: { Payment_Method_ID: number; Method_Name: string }[]
}
