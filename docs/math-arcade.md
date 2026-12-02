# Birchfam Math Arcade

**Pop the Answer** is a private, signed-in page at `/pop-the-answer`. The dashboard and bottom bar both link to it. The five existing avatars open separate profiles; choose a child's picture to start or resume. No additional accounts or public leaderboards.

Starting levels cover visual addition through five, addition through ten, focused times-table practice, multiplication and division, and mixed facts. The game does not store exact ages, school grades, or birth dates. The ten-question round advances with eight first-try correct answers. Quick Pop is optional and pauses while the tab is hidden. A missed fact gets a retry and comes back in later practice. Three successful unhinted days count as remembered; review continues after that. A wrong answer, hint-assisted retry or timeout does not count as independent recall.

Each child/game has one `mathProgress` document in the existing Birchfam database. Its revision prevents stale and duplicate submissions; the server determines accepted answers, score, level and practice plan. Only a valid signed-in family session can read or write game data. The client shows a retry after a failed save instead of advancing. Easy to add Math Masters later: use the game key plus the shared fact catalog, recall and spacing model. No Math Masters game is publicly exposed yet.
