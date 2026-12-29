// O(n) time, O(1) extra space - two pointers instead of a filtered, reversed copy.
bool isPalindrome(char* s) {
    int i = 0, j = (int)strlen(s) - 1;
    while (i < j) {
        // unsigned char: the ctype functions are undefined for negative char values.
        unsigned char a = (unsigned char)s[i], b = (unsigned char)s[j];
        // Skip ignored characters on one side at a time, so each loop step makes progress.
        if (!isalnum(a)) {
            i++;
        } else if (!isalnum(b)) {
            j--;
        } else if (tolower(a) != tolower(b)) {
            return false;
        } else {
            i++;
            j--;
        }
    }
    return true;
}
