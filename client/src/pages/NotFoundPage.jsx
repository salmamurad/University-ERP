import { Link } from "react-router-dom";
import { Button, Card, EmptyState } from "../components/ui.jsx";
import { Compass } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="page">
      <Card>
        <EmptyState
          icon={Compass}
          title="Page not found"
          description="The page you requested does not exist or was moved."
          action={
            <Link to="/">
              <Button>Go to dashboard</Button>
            </Link>
          }
        />
      </Card>
    </div>
  );
}
