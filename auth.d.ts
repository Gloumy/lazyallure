declare module '#auth-utils' {
  interface User {
    id: string
    stravaAthleteId: number
    firstname: string | null
    lastname: string | null
    username: string | null
    profilePicture: string | null
  }

  interface UserSession {
    loggedInAt: number
  }
}

export {}
