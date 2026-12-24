package integrations

// catalog is every service that can be connected. A toolkit the provider has
// no auth config for is listed as unavailable.
var catalog = map[string]Toolkit{
	"github": {
		Slug:   "github",
		Name:   "GitHub",
		WhoAmI: "GITHUB_GET_THE_AUTHENTICATED_USER",
		Label:  "login",
		Actions: set(
			"GITHUB_GET_THE_AUTHENTICATED_USER",
			// Reading (#340).
			"GITHUB_GET_A_REPOSITORY",
			"GITHUB_LIST_REPOSITORIES_FOR_THE_AUTHENTICATED_USER",
			"GITHUB_LIST_BRANCHES",
			"GITHUB_LIST_LABELS_FOR_A_REPOSITORY",
			"GITHUB_LIST_REPOSITORY_ISSUES",
			"GITHUB_LIST_PULL_REQUESTS",
			"GITHUB_GET_AN_ISSUE",
			"GITHUB_GET_A_PULL_REQUEST",
			"GITHUB_COMPARE_TWO_COMMITS",
			// Changing. Nothing here deletes, writes code, or touches
			// settings, secrets or who has access.
			"GITHUB_CREATE_AN_ISSUE",
			"GITHUB_UPDATE_AN_ISSUE",
			"GITHUB_CREATE_AN_ISSUE_COMMENT",
			"GITHUB_CREATE_A_PULL_REQUEST",
			"GITHUB_MERGE_A_PULL_REQUEST",
		),
	},
}

// order is how the screen lists them.
var order = []string{"github"}

func set(names ...string) map[string]bool {
	m := make(map[string]bool, len(names))
	for _, n := range names {
		m[n] = true
	}
	return m
}
