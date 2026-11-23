# Security

School of Testing is a classroom that runs on your own machine. Field Notes, the notebook used in the lessons, is intentionally insecure. Those flaws are the coursework. They are listed in the README under **Planted vulnerabilities (spoilers)**. Please do not report them.

Both servers bind to **127.0.0.1**. Do not change that to a public address, and do not put Field Notes on a host other people can reach. The check that keeps lesson files inside this project folder is not a production sandbox. Stop the server when you are done.

Report a problem when it is outside that planted list: the school itself, the lesson tools, or a server that listens somewhere other than loopback. Open an issue in this repository. There is no bounty. Reports of the planted Field Notes issues will be closed.
