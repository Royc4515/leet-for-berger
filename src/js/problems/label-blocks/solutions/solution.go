// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0700-0799/0763.Partition%20Labels/Solution.go
// O(n) time - one pass for each letter's last index, one greedy pass to cut.
func partitionLabels(s string) []int {
	// Lowercase ASCII only, so indexing bytes is safe and a 26-slot table replaces a map.
	last := [26]int{}
	for i := 0; i < len(s); i++ {
		last[s[i]-'a'] = i
	}
	sizes := []int{}
	start, end := 0, 0
	for i := 0; i < len(s); i++ {
		// Every letter seen in this block drags its end to that letter's final copy.
		end = max(end, last[s[i]-'a'])
		// Reaching the furthest final copy means no letter here appears later: cut now.
		if i == end {
			sizes = append(sizes, i-start+1)
			start = i + 1
		}
	}
	return sizes
}
