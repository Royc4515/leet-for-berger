// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0200-0299/0211.Design%20Add%20and%20Search%20Words%20Data%20Structure/Solution.go
// O(L) per AddWord. A search walks letters directly and branches only at a dot, over the children
// that exist, so with at most 2 dots it visits at most 26^2 paths of length L.
type trieNode struct {
	children [26]*trieNode
	isEnd    bool
}

type WordDictionary struct {
	root *trieNode
}

func Constructor() WordDictionary {
	return WordDictionary{root: &trieNode{}}
}

func (this *WordDictionary) AddWord(word string) {
	node := this.root
	for i := 0; i < len(word); i++ {
		idx := word[i] - 'a'
		if node.children[idx] == nil {
			node.children[idx] = &trieNode{}
		}
		node = node.children[idx]
	}
	node.isEnd = true
}

func (this *WordDictionary) Search(word string) bool {
	return match(word, 0, this.root)
}

func match(word string, i int, node *trieNode) bool {
	for ; i < len(word); i++ {
		if word[i] == '.' {
			// The first child that fits so far can still fail later: try every one.
			for _, child := range node.children {
				if child != nil && match(word, i+1, child) {
					return true
				}
			}
			return false
		}
		node = node.children[word[i]-'a']
		if node == nil {
			return false
		}
	}
	// Reaching a node is not enough: it may only be the beginning of a longer word.
	return node.isEnd
}
