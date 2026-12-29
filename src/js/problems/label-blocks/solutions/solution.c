// O(n) time - one pass for each letter's last index, one greedy pass to cut.
int* partitionLabels(char* s, int* returnSize) {
    int n = strlen(s);
    // Lowercase letters only, so a 26-slot table replaces a hash map.
    int last[26] = {0};
    for (int i = 0; i < n; i++) {
        last[s[i] - 'a'] = i;
    }
    // Each letter lives in exactly one block, so there are at most 26 blocks.
    int* sizes = malloc(sizeof(int) * 26);
    *returnSize = 0;
    for (int i = 0, start = 0, end = 0; i < n; i++) {
        // Every letter seen in this block drags its end to that letter's final copy.
        if (last[s[i] - 'a'] > end) end = last[s[i] - 'a'];
        // Reaching the furthest final copy means no letter here appears later: cut now.
        if (i == end) {
            sizes[(*returnSize)++] = i - start + 1;
            start = i + 1;
        }
    }
    return sizes;
}
