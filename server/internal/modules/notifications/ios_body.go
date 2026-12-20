package notifications

// genericMessageBody is shown on an iPhone for an encrypted message whose text
// the server cannot read (#477). It says something arrived, which is more than
// the sender's name alone, and never carries content.
const genericMessageBody = "New message"

// splitByPlatform separates the tokens that belong to iPhones from the rest.
func splitByPlatform(tokens []string, ios map[string]bool) (phone, rest []string) {
	for _, t := range tokens {
		if ios[t] {
			phone = append(phone, t)
		} else {
			rest = append(rest, t)
		}
	}
	return phone, rest
}

// withGenericBody gives a message push with no text the generic line. A push
// that already has a body, and every other category, is left alone.
func withGenericBody(job PushJob) PushJob {
	// A muted chat's push is silent on purpose: the device decides whether a
	// mention is worth showing (#385), so it must not get an alert here.
	if job.Data["muted"] == "1" {
		return job
	}
	if job.Body == "" && (job.Category == "messages" || job.Category == "groups") {
		job.Body = genericMessageBody
	}
	return job
}
