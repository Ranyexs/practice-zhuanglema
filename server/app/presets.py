"""首次启动预置的常见软件列表。"""

# source: 版本获取来源类型，用于 versions.py
#   npm / pypi / github / maven / official / none
PRESET_SOFTWARE = [
    {"name": "mysql", "display_name": "MySQL", "category": "数据库",
     "source": "github", "repo": "mysql/mysql-server"},
    {"name": "nodejs", "display_name": "Node.js", "category": "运行时",
     "source": "github", "repo": "nodejs/node"},
    {"name": "python", "display_name": "Python", "category": "运行时",
     "source": "github", "repo": "python/cpython"},
    {"name": "java", "display_name": "Java (JDK)", "category": "运行时",
     "source": "none"},
    {"name": "git", "display_name": "Git", "category": "工具",
     "source": "github", "repo": "git/git"},
    {"name": "maven", "display_name": "Maven", "category": "构建工具",
     "source": "maven", "group": "org.apache.maven", "artifact": "maven-core"},
    {"name": "redis", "display_name": "Redis", "category": "数据库",
     "source": "github", "repo": "redis/redis"},
    {"name": "docker", "display_name": "Docker", "category": "容器",
     "source": "github", "repo": "moby/moby"},
    {"name": "nginx", "display_name": "Nginx", "category": "服务器",
     "source": "github", "repo": "nginx/nginx"},
    {"name": "go", "display_name": "Go", "category": "运行时",
     "source": "github", "repo": "golang/go"},
    {"name": "rust", "display_name": "Rust", "category": "运行时",
     "source": "github", "repo": "rust-lang/rust"},
    {"name": "mongodb", "display_name": "MongoDB", "category": "数据库",
     "source": "github", "repo": "mongodb/mongo"},
    {"name": "postgresql", "display_name": "PostgreSQL", "category": "数据库",
     "source": "github", "repo": "postgres/postgres"},
    {"name": "vscode", "display_name": "VS Code", "category": "编辑器",
     "source": "official"},
    {"name": "intellij-idea", "display_name": "IntelliJ IDEA", "category": "IDE",
     "source": "official"},
    {"name": "homebrew", "display_name": "Homebrew", "category": "包管理器",
     "source": "github", "repo": "Homebrew/brew"},
    {"name": "nvm", "display_name": "nvm", "category": "版本管理",
     "source": "github", "repo": "nvm-sh/nvm"},
]

# 软件名 -> 元数据，供版本获取模块使用
PRESET_META = {item["name"]: item for item in PRESET_SOFTWARE}


def seed_presets() -> None:
    from .database import db_cursor

    with db_cursor() as cur:
        for item in PRESET_SOFTWARE:
            cur.execute(
                """INSERT OR IGNORE INTO software (name, display_name, category)
                   VALUES (?, ?, ?)""",
                (item["name"], item["display_name"], item["category"]),
            )
