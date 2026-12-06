END = '$'


class WordDictionary:
    # O(L) per add_word. Each node is a dict from letter to child; the key '$' (never a letter or
    # a dot) marks that a stored word ends here. A search walks letters directly and branches only
    # at a dot, so with at most 2 dots it visits at most 26^2 paths of length L.

    def __init__(self):
        self.root = {}

    def add_word(self, word: str) -> None:
        node = self.root
        for c in word:
            node = node.setdefault(c, {})
        node[END] = True

    def search(self, word: str) -> bool:
        return self._match(word, 0, self.root)

    def _match(self, word: str, i: int, node: dict) -> bool:
        # An index instead of word[i + 1:] slices: no copy of the rest of the pattern per branch.
        while i < len(word):
            c = word[i]
            if c == '.':
                # The first child that fits so far can still fail later: try every one.
                return any(
                    key != END and self._match(word, i + 1, child)
                    for key, child in node.items()
                )
            node = node.get(c)
            if node is None:
                return False
            i += 1
        # Reaching a node is not enough: it may only be the beginning of a longer word.
        return END in node
